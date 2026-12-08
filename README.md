# HSE Admin App

The HSE Admin App is the internal control panel for the HSE Apps team's student-facing apps. Admins use it to keep HSE-SSOT (the shared student list) up to date and to run the Schedule app. It's built with Next.js (pages router), Tailwind, MongoDB for Schedule data, and Neon Postgres through Drizzle for HSE-SSOT.

## What's in it

1. **Home (`/`), HSE-SSOT.** Review student changes made in other apps (approve, edit, undo), upload the student roster (.csv, .xlsx or .xls, with a column check and a full preview before anything saves), and manage the two admin lists.
2. **Schedule App (`/schedule/...`).** Calendar (day types, events, event types, Day Calculator, Break Clock, images), Bell Schedules, Special Schedules and Announcements. The Schedule app reads this MongoDB data, so the document shapes never change.
3. A link to the **Royals Outreach** admin panel.

The old Courses section, the legacy Events page and the Reset Cache button were archived (see `src/archive/README.md`). Their API routes and data are untouched.

## Environment variables

Put these in `.env.local` (git-ignored) or in your host's settings:

| Variable | Used for | Example |
|---|---|---|
| `ADMIN_PASSWORD` | The shared password for `/login` | `testPassword` |
| `SCHEDULE_MONGODB_URI` | Schedule app data (MongoDB, database `Data`) | `mongodb+srv://user:pass@host/?retryWrites=true` |
| `SSOT_DATABASE_URL` | HSE-SSOT (Neon Postgres), used only on the server by `/api/ssot/*` and drizzle-kit. Use the **pooled** connection string. | `postgresql://user:pass@ep-xxx-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require` |
| `COURSES_MONGODB_URI` | Only for the archived Courses API routes. Optional. | `mongodb://...` |

Without `SSOT_DATABASE_URL`, the Home page shows "HSE-SSOT isn't connected yet" and the Schedule pages keep working.

## HSE-SSOT database (Drizzle + Neon)

- Schema: `src/lib/ssot/schema.js` defines `student_data`, `roster_uploads`, `student_changes`, `school_admin_data` and `other_app_admin`.
- Migrations: `db/migrations/`. `0000_init_ssot.sql` creates every table. It has **not** been run anywhere.
- `npm run db:generate` writes a new migration after you change the schema. It needs no database.
- `npm run db:migrate` applies pending migrations to `SSOT_DATABASE_URL`. Run it only against the database you mean to change (try a Neon branch first).
- Before the app can be used, add at least one admin, because the last admin can't be removed. For example: `insert into other_app_admin (id, email, "fName", "lName") values ('20001', 'you@hseapps.org', 'First', 'Last');`

## How to run the app

HSE Admin App is built with Next.js. To run the app, follow these steps:

1. Make sure you have Node.js and npm (or yarn) installed on your machine. You can download Node.js from [the official website](https://nodejs.org/). npm comes bundled with Node.js.

2. Clone the repository:

   ```
   git clone https://github.com/yourusername/hse-admin-app.git
   ```

3. Change to the project directory:

   ```
   cd hse-admin-app
   ```

4. Install the dependencies:

   ```
   npm install
   ```

   or

   ```
   yarn
   ```

5. Run the development server:

   ```
   npm run dev
   ```

   or

   ```
   yarn dev
   ```

6. Open your browser and visit [http://localhost:3000](http://localhost:3000) to view the app.

## Deploying the app

To deploy the app, you can use Vercel, the platform built by the creators of Next.js.
