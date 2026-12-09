// Server-only roster logic: diff an uploaded roster against student_data and apply it.

import { and, eq, inArray, notInArray, sql, desc } from "drizzle-orm";

import { rosterUploads, studentData } from "./schema";
import { LARGE_DEACTIVATION_SHARE, MAX_ROSTER_ROWS, validateRoster } from "./validation";
import { HttpError } from "./http";

const FIELDS = ["fName", "lName", "email", "gradYear"];

/** Reads and validates the posted rows. Returns { valid, invalid }. */
export function parseRosterBody(body) {
  const rows = Array.isArray(body?.rows) ? body.rows : null;
  if (!rows) throw new HttpError(400, "Expected rows: [...]");
  if (rows.length > MAX_ROSTER_ROWS) throw new HttpError(413, `A roster can have at most ${MAX_ROSTER_ROWS} rows.`);
  const safe = rows.map((r, i) => ({
    studentId: r?.studentId,
    fName: r?.fName,
    lName: r?.lName,
    email: r?.email,
    gradYear: r?.gradYear,
    rowNumber: Number.isInteger(r?.rowNumber) ? r.rowNumber : i + 2,
  }));
  return validateRoster(safe);
}

async function loadStudents(db) {
  return db
    .select({
      studentId: studentData.studentId,
      fName: studentData.fName,
      lName: studentData.lName,
      email: studentData.email,
      gradYear: studentData.gradYear,
      active: studentData.active,
    })
    .from(studentData);
}

/**
 * Compares valid file rows with what's stored.
 * Returns lists for the preview plus `emailSwaps` (students whose email changes, needed to apply safely).
 */
export function diffRoster(valid, invalid, stored) {
  const byId = new Map(stored.map((s) => [s.studentId, s]));
  const fileIds = new Set(valid.map((r) => r.studentId));

  // Emails that stay with students who aren't in the file.
  const keptEmails = new Map();
  for (const s of stored) if (!fileIds.has(s.studentId)) keptEmails.set(s.email, s);

  const result = {
    new: [],
    updated: [],
    unchanged: [],
    reactivated: [],
    deactivated: [],
    invalid: [...invalid],
    apply: [], // the rows that will be written
    emailSwaps: [],
  };

  for (const row of valid) {
    const holder = keptEmails.get(row.email);
    if (holder) {
      result.invalid.push({
        rowNumber: row.rowNumber,
        values: row,
        reasons: [`Email already belongs to student ${holder.studentId} (${holder.fName} ${holder.lName}), who isn't in this file`],
      });
      continue;
    }
    result.apply.push(row);
    const cur = byId.get(row.studentId);
    if (!cur) {
      result.new.push(row);
      continue;
    }
    const changes = {};
    for (const f of FIELDS) {
      if (String(cur[f]) !== String(row[f])) changes[f] = [cur[f], row[f]];
    }
    if (changes.email) result.emailSwaps.push(row.studentId);
    const entry = { ...row, changes };
    if (!cur.active) result.reactivated.push(entry);
    else if (Object.keys(changes).length) result.updated.push(entry);
    else result.unchanged.push(row);
  }

  const applyIds = new Set(result.apply.map((r) => r.studentId));
  for (const s of stored) {
    if (s.active && !applyIds.has(s.studentId)) result.deactivated.push(s);
  }

  result.invalid.sort((a, b) => a.rowNumber - b.rowNumber);
  const activeCount = stored.filter((s) => s.active).length;
  result.activeCount = activeCount;
  result.largeDeactivation =
    result.deactivated.length > 0 && result.deactivated.length > activeCount * LARGE_DEACTIVATION_SHARE;
  return result;
}

/** What the preview screen shows (no writes). */
export async function previewRoster(db, body) {
  const { valid, invalid } = parseRosterBody(body);
  const stored = await loadStudents(db);
  const diff = diffRoster(valid, invalid, stored);
  return publicDiff(diff);
}

function publicDiff(diff) {
  return {
    activeCount: diff.activeCount,
    largeDeactivation: diff.largeDeactivation,
    counts: {
      new: diff.new.length,
      updated: diff.updated.length,
      unchanged: diff.unchanged.length,
      deactivated: diff.deactivated.length,
      reactivated: diff.reactivated.length,
      invalid: diff.invalid.length,
    },
    new: diff.new,
    updated: diff.updated,
    unchanged: diff.unchanged,
    deactivated: diff.deactivated,
    reactivated: diff.reactivated,
    invalid: diff.invalid,
  };
}

const CHUNK = 500;

/**
 * Applies a roster in one transaction:
 *   insert roster_uploads, upsert every valid row (file values win, active = true),
 *   deactivate active students missing from the file. Students are never deleted.
 */
export async function applyRoster(db, body, uploadedBy) {
  const fileName = String(body?.fileName || "").trim().slice(0, 255) || "roster";
  const { valid, invalid } = parseRosterBody(body);
  if (!valid.length) throw new HttpError(400, "The file has no valid rows, so nothing was applied.");

  return db.transaction(async (tx) => {
    // Lock the table so two uploads can't interleave.
    await tx.execute(sql`lock table ${studentData} in share row exclusive mode`);
    const stored = await loadStudents(tx);
    const diff = diffRoster(valid, invalid, stored);

    if (!diff.apply.length) throw new HttpError(400, "No rows can be applied. Fix the invalid rows and try again.");
    if (diff.largeDeactivation && body?.confirmLargeDeactivation !== true) {
      throw new HttpError(409, `This would deactivate ${diff.deactivated.length} of ${diff.activeCount} active students. Confirm to continue.`, {
        needsConfirmation: true,
      });
    }

    const [upload] = await tx
      .insert(rosterUploads)
      .values({
        uploadedBy,
        fileName,
        rowCount: diff.apply.length,
        addedCount: diff.new.length,
        updatedCount: diff.updated.length,
        deactivatedCount: diff.deactivated.length,
        reactivatedCount: diff.reactivated.length,
      })
      .returning();

    // Students whose email changes get a placeholder first, so swapped emails
    // don't trip the unique index halfway through the upsert.
    for (let i = 0; i < diff.emailSwaps.length; i += CHUNK) {
      const ids = diff.emailSwaps.slice(i, i + CHUNK);
      await tx
        .update(studentData)
        .set({ email: sql`'swap-' || ${studentData.studentId} || '@pending.invalid'` })
        .where(inArray(studentData.studentId, ids));
    }

    for (let i = 0; i < diff.apply.length; i += CHUNK) {
      const chunk = diff.apply.slice(i, i + CHUNK).map((r) => ({
        studentId: r.studentId,
        fName: r.fName,
        lName: r.lName,
        email: r.email,
        gradYear: r.gradYear,
        active: true,
        source: "roster",
        addedBy: uploadedBy,
        lastUploadId: upload.id,
      }));
      await tx
        .insert(studentData)
        .values(chunk)
        .onConflictDoUpdate({
          target: studentData.studentId,
          set: {
            fName: sql`excluded.f_name`,
            lName: sql`excluded.l_name`,
            email: sql`excluded.email`,
            gradYear: sql`excluded.grad_year`,
            active: true,
            lastUploadId: sql`excluded.last_upload_id`,
          },
        });
    }

    const applyIds = diff.apply.map((r) => r.studentId);
    let deactivated = 0;
    if (diff.deactivated.length) {
      const res = await tx
        .update(studentData)
        .set({ active: false })
        .where(and(eq(studentData.active, true), notInArray(studentData.studentId, applyIds)))
        .returning({ studentId: studentData.studentId });
      deactivated = res.length;
    }

    return {
      upload,
      counts: {
        new: diff.new.length,
        updated: diff.updated.length,
        unchanged: diff.unchanged.length,
        reactivated: diff.reactivated.length,
        deactivated,
        invalid: diff.invalid.length,
      },
    };
  });
}

/** Header line and recent uploads for the roster card. */
export async function rosterStatus(db) {
  const [{ count }] = await db
    .select({ count: sql`count(*)::int` })
    .from(studentData)
    .where(eq(studentData.active, true));
  const recent = await db.select().from(rosterUploads).orderBy(desc(rosterUploads.uploadedAt)).limit(3);
  return { activeCount: count, latest: recent[0] || null, recent };
}

const SORTS = {
  lName: [studentData.lName, studentData.fName],
  fName: [studentData.fName, studentData.lName],
  studentId: [studentData.studentId],
  email: [studentData.email],
  gradYear: [studentData.gradYear, studentData.lName, studentData.fName],
  addedAt: [studentData.addedAt],
};
const PAGE_SIZES = [25, 50, 100];
export const EXPORT_LIMIT = 10000;

/**
 * Searchable, paged view of student_data for the roster table.
 * query: q, status (active|inactive|all), gradYear, source (roster|manual),
 *        sort (see SORTS), dir (asc|desc), page (1-based), pageSize, all=1 (export: every match, no paging).
 */
export async function listStudents(db, query = {}) {
  const where = [];
  const status = ["active", "inactive", "all"].includes(query.status) ? query.status : "active";
  if (status !== "all") where.push(eq(studentData.active, status === "active"));

  const gradYear = Number(query.gradYear);
  if (Number.isInteger(gradYear) && gradYear > 0) where.push(eq(studentData.gradYear, gradYear));
  if (query.source === "roster" || query.source === "manual") where.push(eq(studentData.source, query.source));

  const q = String(query.q || "").trim().slice(0, 100);
  if (q) {
    // Every word must match the ID, a name or the email; "jane doe" finds Jane Doe.
    for (const word of q.split(/\s+/)) {
      const like = `%${word.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
      where.push(
        sql`(${studentData.studentId} ilike ${like} or ${studentData.fName} ilike ${like} or ${studentData.lName} ilike ${like} or ${studentData.email} ilike ${like})`
      );
    }
  }
  const cond = where.length ? and(...where) : undefined;

  const sortCols = SORTS[query.sort] || SORTS.lName;
  const dir = query.dir === "desc" ? desc : (c) => c;
  const orderBy = [...sortCols.map(dir), studentData.studentId];

  const exportAll = query.all === "1" || query.all === "true";
  const pageSize = exportAll ? EXPORT_LIMIT : PAGE_SIZES.includes(Number(query.pageSize)) ? Number(query.pageSize) : 25;

  const [{ total }] = await db.select({ total: sql`count(*)::int` }).from(studentData).where(cond);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = exportAll ? 1 : Math.min(Math.max(1, Math.floor(Number(query.page)) || 1), pages);

  const rows = await db
    .select({
      studentId: studentData.studentId,
      fName: studentData.fName,
      lName: studentData.lName,
      email: studentData.email,
      gradYear: studentData.gradYear,
      active: studentData.active,
      source: studentData.source,
      addedBy: studentData.addedBy,
      addedAt: studentData.addedAt,
    })
    .from(studentData)
    .where(cond)
    .orderBy(...orderBy)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  // Filter options and totals for the header (unfiltered).
  const years = await db
    .selectDistinct({ gradYear: studentData.gradYear })
    .from(studentData)
    .orderBy(studentData.gradYear);
  const [counts] = await db
    .select({
      active: sql`count(*) filter (where ${studentData.active})::int`,
      inactive: sql`count(*) filter (where not ${studentData.active})::int`,
    })
    .from(studentData);

  return { rows, total, page, pages, pageSize, gradYears: years.map((y) => y.gradYear), counts };
}
