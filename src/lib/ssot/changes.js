// Server-only logic for the student_changes review queue.
// Changes are already applied when they're made; reviewing never deletes a row.

import { and, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";

import { studentChanges, studentData } from "./schema";
import { validateStudent } from "./validation";
import { HttpError } from "./http";

const ACTIONS = ["manual_add", "reactivate", "correction"];
// Fields an Undo may restore from details, mapped from the names other apps may use.
const FIELD_ALIASES = {
  fName: "fName",
  f_name: "fName",
  lName: "lName",
  l_name: "lName",
  email: "email",
  gradYear: "gradYear",
  grad_year: "gradYear",
  active: "active",
};

const LIST_LIMIT = 300;

/** Lists changes. status: "open" (unreviewed) or "reviewed". Filters: app, action, days. */
export async function listChanges(db, query) {
  const status = query.status === "reviewed" ? "reviewed" : "open";
  const where = [status === "open" ? isNull(studentChanges.reviewedAt) : isNotNull(studentChanges.reviewedAt)];
  if (query.app) where.push(eq(studentChanges.app, String(query.app)));
  if (query.action && ACTIONS.includes(query.action)) where.push(eq(studentChanges.action, query.action));
  const days = Number(query.days);
  if (Number.isFinite(days) && days > 0) {
    where.push(gte(studentChanges.changedAt, sql`now() - make_interval(days => ${Math.min(days, 3650)})`));
  }

  const rows = await db
    .select({
      id: studentChanges.id,
      studentId: studentChanges.studentId,
      action: studentChanges.action,
      changedBy: studentChanges.changedBy,
      app: studentChanges.app,
      changedAt: studentChanges.changedAt,
      details: studentChanges.details,
      reviewedAt: studentChanges.reviewedAt,
      reviewedBy: studentChanges.reviewedBy,
      reviewOutcome: studentChanges.reviewOutcome,
      student: {
        fName: studentData.fName,
        lName: studentData.lName,
        email: studentData.email,
        gradYear: studentData.gradYear,
        active: studentData.active,
      },
    })
    .from(studentChanges)
    .leftJoin(studentData, eq(studentData.studentId, studentChanges.studentId))
    .where(and(...where))
    .orderBy(status === "open" ? desc(studentChanges.changedAt) : desc(studentChanges.reviewedAt))
    .limit(LIST_LIMIT + 1);

  const [{ openCount }] = await db
    .select({ openCount: sql`count(*)::int` })
    .from(studentChanges)
    .where(isNull(studentChanges.reviewedAt));

  const apps = await db
    .selectDistinct({ app: studentChanges.app })
    .from(studentChanges)
    .orderBy(studentChanges.app);

  return {
    status,
    openCount,
    apps: apps.map((a) => a.app),
    truncated: rows.length > LIST_LIMIT,
    changes: rows.slice(0, LIST_LIMIT),
  };
}

const markReviewed = (outcome, reviewer) => ({
  reviewedAt: sql`now()`,
  reviewedBy: reviewer,
  reviewOutcome: outcome,
});

/** Approve: data stays, rows are marked reviewed. Only unreviewed rows change. */
export async function approveChanges(db, ids, reviewer) {
  const clean = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter(Number.isInteger))];
  if (!clean.length) throw new HttpError(400, "Pick at least one change to approve.");
  if (clean.length > 500) throw new HttpError(400, "Approve at most 500 changes at a time.");
  const res = await db
    .update(studentChanges)
    .set(markReviewed("approved", reviewer))
    .where(and(inArray(studentChanges.id, clean), isNull(studentChanges.reviewedAt)))
    .returning({ id: studentChanges.id });
  return { approved: res.length, skipped: clean.length - res.length };
}

async function lockOpenChange(tx, id) {
  const changeId = Number(id);
  if (!Number.isInteger(changeId)) throw new HttpError(400, "Missing change id.");
  const [change] = await tx
    .select()
    .from(studentChanges)
    .where(eq(studentChanges.id, changeId))
    .for("update");
  if (!change) throw new HttpError(404, "That change no longer exists.");
  if (change.reviewedAt) throw new HttpError(409, "Someone already reviewed this change.");
  return change;
}

/** Edit: fix the student record, then mark the change resolved as "edited". */
export async function editChange(db, id, student, reviewer) {
  const { value, reasons } = validateStudent({ ...student, studentId: student?.studentId ?? "000000" });
  // The ID itself can't be edited here.
  const fieldReasons = reasons.filter((r) => !r.startsWith("Student ID"));
  if (fieldReasons.length) throw new HttpError(400, fieldReasons.join(". ") + ".");

  return db.transaction(async (tx) => {
    const change = await lockOpenChange(tx, id);
    const update = { fName: value.fName, lName: value.lName, email: value.email, gradYear: value.gradYear };
    if (typeof student?.active === "boolean") update.active = student.active;
    const res = await tx
      .update(studentData)
      .set(update)
      .where(eq(studentData.studentId, change.studentId))
      .returning({ studentId: studentData.studentId });
    if (!res.length) throw new HttpError(404, "That student no longer exists.");
    await tx.update(studentChanges).set(markReviewed("edited", reviewer)).where(eq(studentChanges.id, change.id));
    return { ok: true };
  });
}

/**
 * Undo: put the old values back, then mark the change resolved as "reverted".
 *   manual_add -> deactivate the student (never delete)
 *   reactivate -> deactivate again
 *   correction -> restore each old value in details ({ field: [old, new] })
 */
export async function undoChange(db, id, reviewer) {
  return db.transaction(async (tx) => {
    const change = await lockOpenChange(tx, id);
    let update = {};
    if (change.action === "manual_add" || change.action === "reactivate") {
      update.active = false;
    } else {
      const details = change.details && typeof change.details === "object" ? change.details : {};
      for (const [rawField, pair] of Object.entries(details)) {
        const field = FIELD_ALIASES[rawField];
        if (!field || !Array.isArray(pair) || pair.length < 1) continue;
        let old = pair[0];
        if (field === "email" && typeof old === "string") old = old.trim().toLowerCase();
        if (field === "gradYear") old = Number(old);
        if (old === null || old === undefined || (field === "gradYear" && !Number.isInteger(old))) continue;
        update[field] = old;
      }
      if (!Object.keys(update).length) {
        throw new HttpError(422, "This change has no old values to restore. Use Edit to fix the record instead.");
      }
    }
    const res = await tx
      .update(studentData)
      .set(update)
      .where(eq(studentData.studentId, change.studentId))
      .returning({ studentId: studentData.studentId });
    if (!res.length) throw new HttpError(404, "That student no longer exists.");
    await tx.update(studentChanges).set(markReviewed("reverted", reviewer)).where(eq(studentChanges.id, change.id));
    return { ok: true, restored: update };
  });
}
