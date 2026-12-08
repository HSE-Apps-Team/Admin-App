// Server-only logic for the two admin lists. Both lists have the same access.
// Removing an admin is a hard delete (there is no inactive state).

import { asc, eq, sql } from "drizzle-orm";

import { otherAppAdmin, schoolAdminData } from "./schema";
import { validateAdmin } from "./validation";
import { HttpError } from "./http";

const TABLES = {
  school: { table: schoolAdminData, id: schoolAdminData.adminId, idKey: "adminId" },
  other: { table: otherAppAdmin, id: otherAppAdmin.id, idKey: "id" },
};

function pick(list) {
  const t = TABLES[list];
  if (!t) throw new HttpError(400, "Unknown admin list.");
  return t;
}

const toRow = (idKey) => (r) => ({ id: r[idKey], fName: r.fName, lName: r.lName, email: r.email });

export async function listAdmins(db) {
  const [school, other] = await Promise.all([
    db.select().from(schoolAdminData).orderBy(asc(schoolAdminData.lName), asc(schoolAdminData.fName)),
    db.select().from(otherAppAdmin).orderBy(asc(otherAppAdmin.lName), asc(otherAppAdmin.fName)),
  ]);
  return { school: school.map(toRow("adminId")), other: other.map(toRow("id")) };
}

function checked(list, body) {
  const { value, reasons } = validateAdmin(list, body || {});
  if (reasons.length) throw new HttpError(400, reasons.join(". ") + ".");
  return value;
}

export async function addAdmin(db, body) {
  const t = pick(body?.list);
  const v = checked(body.list, body);
  const [row] = await db
    .insert(t.table)
    .values({ [t.idKey]: v.id, fName: v.fName, lName: v.lName, email: v.email })
    .returning();
  return toRow(t.idKey)(row);
}

export async function updateAdmin(db, body) {
  const t = pick(body?.list);
  const originalId = String(body?.originalId ?? "").trim();
  if (!originalId) throw new HttpError(400, "Missing the admin's current ID.");
  const v = checked(body.list, body);
  const [row] = await db
    .update(t.table)
    .set({ [t.idKey]: v.id, fName: v.fName, lName: v.lName, email: v.email })
    .where(eq(t.id, originalId))
    .returning();
  if (!row) throw new HttpError(404, "That admin no longer exists.");
  return toRow(t.idKey)(row);
}

/**
 * Removes an admin. Blocks removing the last admin across both lists.
 * (Blocking self-removal needs a real signed-in identity; add it with Microsoft sign-in.)
 */
export async function removeAdmin(db, body) {
  const t = pick(body?.list);
  const id = String(body?.id ?? "").trim();
  if (!id) throw new HttpError(400, "Missing admin ID.");
  return db.transaction(async (tx) => {
    await tx.execute(sql`lock table ${schoolAdminData}, ${otherAppAdmin} in share row exclusive mode`);
    const [[school], [other]] = await Promise.all([
      tx.select({ n: sql`count(*)::int` }).from(schoolAdminData),
      tx.select({ n: sql`count(*)::int` }).from(otherAppAdmin),
    ]);
    const total = Number(school.n) + Number(other.n);
    if (total <= 1) throw new HttpError(409, "You can't remove the last admin. Add another admin first.");
    const res = await tx.delete(t.table).where(eq(t.id, id)).returning();
    if (!res.length) throw new HttpError(404, "That admin no longer exists.");
    return { ok: true };
  });
}
