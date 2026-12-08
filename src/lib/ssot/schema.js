// HSE-SSOT schema (Neon Postgres), defined with Drizzle.
//
// Column names follow the overhaul brief (design/HSE-Admin-Overhaul-Brief.md),
// with snake_case name columns (f_name, l_name), so other HSE apps that read
// SSOT can use the same names. The SQL migration generated from this file is in
// db/migrations (npm run db:generate). Nothing here runs against a database by itself.

import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

/** One row per roster file applied from the Home page. */
export const rosterUploads = pgTable(
  "roster_uploads",
  {
    id: serial("id").primaryKey(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
    uploadedBy: text("uploaded_by").notNull(),
    fileName: text("file_name").notNull(),
    rowCount: integer("row_count").notNull().default(0), // valid rows applied
    addedCount: integer("added_count").notNull().default(0),
    updatedCount: integer("updated_count").notNull().default(0),
    deactivatedCount: integer("deactivated_count").notNull().default(0),
    reactivatedCount: integer("reactivated_count").notNull().default(0),
  },
  (t) => [index("roster_uploads_uploaded_at_idx").on(t.uploadedAt)]
);

/** The shared student list. Students are never deleted, only set inactive. */
export const studentData = pgTable(
  "student_data",
  {
    studentId: varchar("student_id", { length: 6 }).primaryKey(),
    fName: text("f_name").notNull(),
    lName: text("l_name").notNull(),
    email: text("email").notNull(), // always stored lowercase
    gradYear: integer("grad_year").notNull(),
    active: boolean("active").notNull().default(true),
    source: text("source").notNull().default("roster"), // 'roster' | 'manual'
    addedBy: text("added_by"),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
    lastUploadId: integer("last_upload_id").references(() => rosterUploads.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("student_data_email_key").on(t.email),
    index("student_data_active_idx").on(t.active),
    check("student_data_id_6_digits", sql`${t.studentId} ~ '^[0-9]{6}$'`),
    check("student_data_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("student_data_source", sql`${t.source} in ('roster', 'manual')`),
  ]
);

/**
 * Changes other apps make to SSOT (applied immediately) waiting for admin review.
 * details holds old -> new values, e.g. { "f_name": ["Jon", "John"] } (camelCase keys like "fName" also work).
 * Rows are never deleted; reviewing sets reviewed_at, reviewed_by and review_outcome.
 */
export const studentChanges = pgTable(
  "student_changes",
  {
    id: serial("id").primaryKey(),
    studentId: varchar("student_id", { length: 6 })
      .notNull()
      .references(() => studentData.studentId, { onDelete: "restrict" }),
    action: text("action").notNull(), // 'manual_add' | 'reactivate' | 'correction'
    changedBy: text("changed_by").notNull(),
    app: text("app").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
    details: jsonb("details").notNull().default(sql`'{}'::jsonb`),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by"),
    reviewOutcome: text("review_outcome"), // 'approved' | 'edited' | 'reverted'
  },
  (t) => [
    index("student_changes_unreviewed_idx").on(t.changedAt).where(sql`${t.reviewedAt} is null`),
    index("student_changes_student_idx").on(t.studentId),
    check("student_changes_action", sql`${t.action} in ('manual_add', 'reactivate', 'correction')`),
    check(
      "student_changes_outcome",
      sql`${t.reviewOutcome} is null or ${t.reviewOutcome} in ('approved', 'edited', 'reverted')`
    ),
    check(
      "student_changes_review_complete",
      sql`(${t.reviewedAt} is null) = (${t.reviewOutcome} is null)`
    ),
  ]
);

/** School administrators. Removing one is a hard delete. */
export const schoolAdminData = pgTable(
  "school_admin_data",
  {
    adminId: text("admin_id").primaryKey(), // entered by hand
    email: text("email").notNull(), // lowercase, must end in @hse.k12.in.us
    fName: text("f_name").notNull(),
    lName: text("l_name").notNull(),
  },
  (t) => [
    uniqueIndex("school_admin_data_email_key").on(t.email),
    check("school_admin_data_email_domain", sql`${t.email} like '%@hse.k12.in.us'`),
  ]
);

/** App admins who aren't school administrators (HSE Apps team and helpers). Same permissions. */
export const otherAppAdmin = pgTable(
  "other_app_admin",
  {
    id: text("id").primaryKey(), // entered by hand
    email: text("email").notNull(), // lowercase
    fName: text("f_name").notNull(),
    lName: text("l_name").notNull(),
  },
  (t) => [uniqueIndex("other_app_admin_email_key").on(t.email)]
);
