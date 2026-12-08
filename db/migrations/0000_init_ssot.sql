CREATE TABLE "other_app_admin" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"f_name" text NOT NULL,
	"l_name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roster_uploads" (
	"id" serial PRIMARY KEY NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"uploaded_by" text NOT NULL,
	"file_name" text NOT NULL,
	"row_count" integer DEFAULT 0 NOT NULL,
	"added_count" integer DEFAULT 0 NOT NULL,
	"updated_count" integer DEFAULT 0 NOT NULL,
	"deactivated_count" integer DEFAULT 0 NOT NULL,
	"reactivated_count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "school_admin_data" (
	"admin_id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"f_name" text NOT NULL,
	"l_name" text NOT NULL,
	CONSTRAINT "school_admin_data_email_domain" CHECK ("school_admin_data"."email" like '%@hse.k12.in.us')
);
--> statement-breakpoint
CREATE TABLE "student_changes" (
	"id" serial PRIMARY KEY NOT NULL,
	"student_id" varchar(6) NOT NULL,
	"action" text NOT NULL,
	"changed_by" text NOT NULL,
	"app" text NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text,
	"review_outcome" text,
	CONSTRAINT "student_changes_action" CHECK ("student_changes"."action" in ('manual_add', 'reactivate', 'correction')),
	CONSTRAINT "student_changes_outcome" CHECK ("student_changes"."review_outcome" is null or "student_changes"."review_outcome" in ('approved', 'edited', 'reverted')),
	CONSTRAINT "student_changes_review_complete" CHECK (("student_changes"."reviewed_at" is null) = ("student_changes"."review_outcome" is null))
);
--> statement-breakpoint
CREATE TABLE "student_data" (
	"student_id" varchar(6) PRIMARY KEY NOT NULL,
	"f_name" text NOT NULL,
	"l_name" text NOT NULL,
	"email" text NOT NULL,
	"grad_year" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"source" text DEFAULT 'roster' NOT NULL,
	"added_by" text,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_upload_id" integer,
	CONSTRAINT "student_data_id_6_digits" CHECK ("student_data"."student_id" ~ '^[0-9]{6}$'),
	CONSTRAINT "student_data_email_lowercase" CHECK ("student_data"."email" = lower("student_data"."email")),
	CONSTRAINT "student_data_source" CHECK ("student_data"."source" in ('roster', 'manual'))
);
--> statement-breakpoint
ALTER TABLE "student_changes" ADD CONSTRAINT "student_changes_student_id_student_data_student_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."student_data"("student_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_data" ADD CONSTRAINT "student_data_last_upload_id_roster_uploads_id_fk" FOREIGN KEY ("last_upload_id") REFERENCES "public"."roster_uploads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "other_app_admin_email_key" ON "other_app_admin" USING btree ("email");--> statement-breakpoint
CREATE INDEX "roster_uploads_uploaded_at_idx" ON "roster_uploads" USING btree ("uploaded_at");--> statement-breakpoint
CREATE UNIQUE INDEX "school_admin_data_email_key" ON "school_admin_data" USING btree ("email");--> statement-breakpoint
CREATE INDEX "student_changes_unreviewed_idx" ON "student_changes" USING btree ("changed_at") WHERE "student_changes"."reviewed_at" is null;--> statement-breakpoint
CREATE INDEX "student_changes_student_idx" ON "student_changes" USING btree ("student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "student_data_email_key" ON "student_data" USING btree ("email");--> statement-breakpoint
CREATE INDEX "student_data_active_idx" ON "student_data" USING btree ("active");