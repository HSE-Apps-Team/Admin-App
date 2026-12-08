// Looks up whether an email belongs to an HSE Admin user (either admin list).
//
// Used by sign-in (src/auth.js), which also runs inside the Edge middleware, so this
// uses Neon's HTTP driver (plain fetch) instead of the WebSocket Pool in ./db.js.

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq, sql } from "drizzle-orm";

import { otherAppAdmin, schoolAdminData } from "./schema";

/**
 * Returns { email, firstName, lastName } for an admin, or null if the email is in
 * neither school_admin_data nor other_app_admin. Throws if the database can't be reached.
 */
export async function findAdmin(email) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!normalized) return null;

  const url = process.env.SSOT_DATABASE_URL;
  if (!url) throw new Error("SSOT_DATABASE_URL is not set, so admins can't be checked.");
  const db = drizzle({ client: neon(url) });

  const pick = (t) => ({ email: t.email, firstName: t.fName, lastName: t.lName });
  const [row] = await db
    .select(pick(schoolAdminData))
    .from(schoolAdminData)
    .where(eq(sql`lower(${schoolAdminData.email})`, normalized))
    .unionAll(
      db
        .select(pick(otherAppAdmin))
        .from(otherAppAdmin)
        .where(eq(sql`lower(${otherAppAdmin.email})`, normalized))
    )
    .limit(1);

  return row ? { email: normalized, firstName: row.firstName, lastName: row.lastName } : null;
}
