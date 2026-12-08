# Prompt for Claude Code: HSE Admin App makeover

Copy everything below the line into Claude Code, opened in the `Admin-App` repo.

---

You're doing a full UI makeover of the HSE Admin App (this repo: Next.js 15 pages router, React 18, Tailwind, MongoDB for the Schedule app data). There are two parts:

1. **Restyle everything that exists** to match the new mockups, without changing how any of it works.
2. **Build the new Home page** for HSE SSOT (the shared student list): roster upload, review queue for student changes, and admin lists.

The number one rule: **everything that works today has to keep working exactly the same.** The Schedule app reads this MongoDB data directly, so a broken save here breaks the live app for students.

## Read these first

* `design/HSE-Admin-Overhaul-Brief.md`: the full product brief (what each section does, data, validation rules).
* `design/mockups/README.md`, then every `design/mockups/*.mockup.html`: the approved designs. The README explains how to read them and lists the design tokens. Match them closely: colors, spacing, radii, type sizes, copy and layout.
* All of `src/` so you know the current behavior before you touch it.

Where this prompt and the brief disagree, **this prompt wins**. These decisions were made after the brief was written.

## Decisions that override the brief

* **Day naming:** The UI says "Blue Day", never "Royal Day". Don't change stored values: the `Schedules` docs keep `Type: "Royal"` and `Type: "Gray"`, and `DayCache` keeps `"Blue"`, `"Gray"`, `"Special"`, `"OffDay"`, `"Weekend"`. Map these to labels in the UI only (show `OffDay` as "Off Day").
* **Bell Schedules (`/schedule`):** Period names stay fixed and only start and end times are editable, same as today. Times stay the same free text strings (like `7:30 AM`). Lunch keys come from the data. Show D lunch Bag Pickup only when it exists, as today.
* **Special Schedules (`/schedule/special`):** Behavior stays exactly as it is now:
  * Create, select, edit name and Special Type, delete.
  * Add period, and Add lunch (B, then C, then D).
  * Is Passing Period, and Is Lunch Period, which is disabled while Passing is on.
  * Bag Drop off toggle on B lunch and Bag Pickup toggle on D lunch.
  * **Do not** add remove or reorder for periods.
* **Calendar (`/schedule/calendar`):** New look only. Keep every interaction and feature the way it works now:
  * **Selecting days:** left click sets the start date and right click sets the end date, with the same swap logic.
  * **Month navigation.**
  * **Day cells:** each day shows its DayCache type, plus its events in their event type colors.
  * **Day Calculator:** a Blue Day / Gray Day toggle (only those two options), then one "Calculate and Save Days" click that saves right away, as today. No preview step.
  * **Events:** a list for the selected range with Edit and Delete. Clicking an event selects its dates. The Create/Edit form has the same fields: title, description, start, end, Off Day, event type, special schedule.
  * **Event Types:** create, edit and delete, each with a name and a color.
  * **Image Manager:** upload, list and delete only, keeping the existing client side compression. No rename, no replace.
  * **Break Clock:** name, start, end and Save. It stays on this page.
* **Announcements (`/schedule/announcements`):** create, list and delete, same as today.
* **No schedule API changes.** Don't change any file in `src/pages/api/schedule/` or the shape of any MongoDB document. The UI must send exactly the same requests and bodies it sends today.
* **Archive, don't delete,** these legacy features. Remove them from all navigation and UI, and move their page components out of `src/pages` (for example into `src/archive/`) so they no longer get routes. Leave their API routes and the data untouched.
  * Events (legacy) page: `src/pages/schedule/events.jsx`
  * Reset Cache button on Main Schedules (the `/api/schedule/cache` call)
  * All of Courses: `src/pages/courses/*` and the Courses menu
* **Auth stays the shared password for now.** Restyle `/login` but keep how it works (`/api/auth`, the `adminToken` cookie, `src/middleware.js`). Microsoft sign-in is a later phase, so don't build it. Add a small `/api/logout` that clears the cookie for the Sign out link. Until there's a real identity, the user chip shows a generic "Admin" with an "A" avatar. Build it so it can take a first and last name later.

## Shared layout (every page except login)

Follow the mockups:

* **Header band:** royal blue `#164998` with an 8px red `#D10F2F` bottom stripe. It holds:
  * the HSE Apps logo and "HSE Admin" (links to `/`)
  * nav links: **Home**, **Schedule App** (goes to `/schedule/calendar`), and **Royals Outreach** (`https://royalsoutreach.com/admin`, new tab, external icon)
  * the user chip with Sign out
* **Schedule tabs:** the Schedule pages add a "Schedule App" title and tabs inside the band, in this order: Calendar (`/schedule/calendar`), Bell Schedules (`/schedule`), Special Schedules (`/schedule/special`), Announcements (`/schedule/announcements`). This replaces the old sidebar and `src/menudata.js` for Schedule.
* **Fonts and icons:** Poppins via `next/font/google`. Bootstrap Icons via the `bootstrap-icons` npm package.
* **Tokens:** put the colors from `design/mockups/README.md` in `tailwind.config.js` under `theme.extend`.
* **Assets:** copy the logos from `design/mockups/assets/` into `public/`. Use the Royals Outreach logo on its Home shortcut and the HSE Apps logo on the Schedule Admin shortcut.
* **Feedback:**
  * Replace every `alert()` with a small toast.
  * Every list needs a loading state, an empty state and an error state.
  * Ask for confirmation, in a modal and never `confirm()`, before: applying a roster, deleting a special schedule, event, event type, image, announcement or admin, and undoing a student change.
* **Responsive:** desktop first, and it must still work on a tablet. The flex layouts in the mockups already wrap.

## New Home page (`/`), HSE SSOT

Build it to match `01-home.mockup.html`. Everything happens on this page.

**Database.** HSE SSOT lives in Neon Postgres, which this repo doesn't use yet.
* Read the connection string from a new env var, `SSOT_DATABASE_URL`, and document it in the README.
* Use `@neondatabase/serverless` or `pg`, server side only.
* **Ask me** whether the tables already exist before you create anything. If they don't, write the SQL as a migration file in `db/` and **don't run it** against any database without my OK.
* Tables, from the brief: `student_data`, `roster_uploads`, `student_changes`, `school_admin_data`, `other_app_admin`. Admins need a required ID. Use the `admin_id` / `id` columns, and they are entered by hand when adding an admin.

**Shortcut tiles:**
* Review changes: red, with the unreviewed count.
* Upload roster and Admins: these scroll to their sections.
* Schedule Admin and Royals Outreach: these open those apps.

**Review student changes:**
* Two tabs: To review (shows the count) and Reviewed.
* Filters by app, action and date. Select rows and use Approve selected.
* Each row shows the student, ID, action, old → new values, who made the change, the app and when.
* **Approve** marks the row reviewed and keeps the data.
* **Edit** fixes the student record and marks the row resolved as edited.
* **Undo** puts the old values back (for example, deactivating a student who was wrongly added) and marks it reverted.
* Rows are never deleted. Store who reviewed and when. The badge count matches the number of unreviewed rows.

**Student roster:**
* Accept .csv, .xlsx and .xls. Use SheetJS (`xlsx`) for Excel files.
* Show the "Name your columns like this" cards with these headers. Matching is case insensitive and extra columns are ignored:

  | Column | Rule |
  |---|---|
  | Student ID | 6 digits |
  | First Name | required |
  | Last Name | required |
  | Email | must end in `@hsestudents.org` |
  | Grad Year | sensible 4 digit year |

* Duplicate IDs and emails are invalid. Lowercase emails before checking.
* "Download template" makes a CSV with those headers in the browser.
* If headers don't match, let the admin fix the column mapping and show the first few rows.
* **Preview before anything is written.** Show counts that open into tables:
  * New
  * Updated, with each changed field shown old → new
  * Unchanged
  * Will be deactivated
  * Reactivated
  * Invalid rows, with the reason for each
* Show a strong warning when a lot of students would be deactivated (for example, more than 10% of active students).
* **Apply** only after confirmation, in one transaction:
  * Insert one `roster_uploads` row.
  * Upsert students, so names, email and grad year from the file overwrite what's stored.
  * Set missing students to inactive. **Never delete students.**
  * Show a result summary afterwards.
* Show the current list line (date, who uploaded, student count) and the 3 most recent uploads.

**Admins:**
* School admins and Other app admins side by side, each with name, ID, email, edit and remove.
* Each list has an add row where ID, First name, Last name and Email are all required. School admin emails must end in `@hse.k12.in.us`.
* Removing is permanent, so confirm first.
* Block removing the last admin. Also block removing yourself once sign-in knows who you are (skip that check while auth is the shared password).

**API:** put the new routes under `src/pages/api/ssot/`. Validate everything on the server too, not just in the browser.

## How to work

1. Start a branch, `ui-makeover`. Commit in small steps with clear messages.
2. **Before changing any UI**, write `design/PARITY_CHECKLIST.md`. List every current feature, with the exact `fetch` call and body each one sends, and where it will live in the new UI. Keep it updated, and check every item at the end.
3. Do the shared layout and login first, then Bell Schedules, Special Schedules, Announcements and Calendar, then the SSOT Home page.
4. Refactor freely inside components, but keep the requests and data the same. If you find what looks like a bug in existing behavior, **don't fix it on your own**. List it in your final summary so I can decide.
5. **Never write to the production MongoDB or Neon databases while testing.** If you need to test saves, ask me for a test database first.
6. Don't commit `.env` or any secrets.

## Done means

* `npm run build` and `npm run lint` both pass.
* Every item in `design/PARITY_CHECKLIST.md` is checked.
* Every request each Schedule page sends matches the old one, with the same URL, method and body.
* The old Events, Reset Cache and Courses UIs are not reachable, and their code is in `src/archive/`.
* The Home page works end to end against a test database:
  * Upload a sample roster, preview it and apply it.
  * Approve, edit and undo student changes.
  * Add, edit and remove admins.
* Every screen matches its mockup on desktop and still works on a tablet.
* You finish with a short summary: what changed, any suspected bugs you left alone, and anything I need to set up (env vars, migrations).
