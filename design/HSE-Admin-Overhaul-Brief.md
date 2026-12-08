# HSE Admin App: overhaul brief (for UI drafting)

## What this app is
The HSE Admin App is the internal control panel for the Hamilton Southeastern (HSE) Apps team's student-facing apps. School administrators and a few app admins use it to:
1. Keep **HSE-SSOT** up to date. It's the school's single source of truth for students: one shared student list that other apps (Royals Outreach, later a clubs attendance app, and possibly Royal Rumble) read from.
2. Run the **Schedule app**: bell schedules, special schedules, the school calendar, announcements and the break countdown.
3. Jump to the **Royals Outreach** admin panel, a separate app at royalsoutreach.com/admin.

The old **Courses** section (course catalog, diplomas, subjects and tags) is being archived because that app is discontinued. It shouldn't appear anywhere in the new UI.

## Who uses it, and sign-in
- Sign-in is **Sign in with Microsoft** only, using school accounts.
- After sign-in, the app checks the user's email against two lists:
  - **School admins** (`school_admin_data`): the school's actual administrators.
  - **Other app admins** (`other_app_admin`): people who run the apps but aren't school administrators, such as the HSE Apps team.
  - Both lists have **exactly the same permissions** in this app. There are no role differences to design for.
- Anyone on neither list is redirected to **https://hseapps.org**, so there's no "access denied" page to design.
- The UI should show the signed-in person's name, built from first and last name, with initials for an avatar, plus a Sign out action.
- Until Microsoft sign-in ships, the current shared-password login page stays as is.

## Information architecture
```
/                Home (SSOT dashboard)
  ├─ Roster upload
  ├─ Student changes review queue
  ├─ Admin lists (School Admins, Other App Admins)
  └─ App launcher: [Schedule Admin]  [Royals Outreach Admin ↗]
/schedule/...    Schedule admin (sections below)
```
There's a top bar on every page with the logo, "HSE Admin", the user menu and a way back to Home. Schedule pages also get a section nav.

## Home page (top to bottom)

### 1. Student roster upload
- A drop zone and file picker that accepts **.csv, .xlsx and .xls**.
- Show the date of the latest upload and who did it, for example "Current list uploaded Aug 12, 2026 by J. Smith · 2,310 students".
- **Column mapping:** detect the columns automatically (student ID, first name, last name, email, grad year). Let the admin fix the mapping when headers don't match, and show a sample of the first rows.
- **Validation:**
  - IDs must be 6 digits, unique within the file.
  - Email is required, lowercased, and must be unique.
  - Grad year must be a sensible year.
  - Required fields can't be blank.
  - Invalid rows are listed with the reason, and they're skipped rather than imported.
- **Preview before anything is written.** This is the key screen. Show summary counts:
  - **New:** add these students.
  - **Updated:** list exactly which fields change, old → new.
  - **Unchanged.**
  - **Will be deactivated:** students currently active who aren't in the file (they graduated or left).
  - **Reactivated:** students who were inactive and are back in the file.
  - **Invalid rows:** skipped.

  Each count can be expanded into a table. Show a strong warning when the deactivation count is large, for example if someone uploads a seniors-only file by mistake.
- **Confirm → apply.** Then show a result summary. Each upload creates a `roster_uploads` record.
- The roster is authoritative. Names, email and grad year from the upload overwrite what's stored. Students are never deleted, only set to inactive.
- Optional: an upload history list (date, by, file, counts).

### 2. Student changes (review queue)
- Other apps can make small changes to SSOT. For example, Royals Outreach staff can add a mid-year student or reactivate one.
- Changes are **applied immediately**. Each one also creates a `student_changes` row that admins review afterwards.
- **Default view:** unreviewed changes, newest first. Each row shows:
  - Student (name and ID)
  - Action: Added manually, Reactivated or Edited
  - What changed (old → new)
  - Changed by (email)
  - Which app
  - When
- **Row actions:**
  - **Approve:** the data stays as it is, and the row is marked reviewed (who and when).
  - **Edit:** fix a typo in the student record. The change is marked resolved, and it leaves the queue.
  - **Undo/Revert:** roll the change back to its old values, for example deactivating a wrongly added student. The change is marked resolved, and it leaves the queue.
- Resolved changes are **never deleted**. They move to a "Reviewed" tab that shows what happened (Approved, Edited or Reverted), who did it and when.
- Support bulk approve, with filters by app, action and date.
- Show a badge count of unreviewed changes in the header or nav.

### 3. Admin lists (on the home page, below the changes queue)
There are two tables with the same layout: **School Admins** and **Other App Admins**. They can sit side by side or stacked.
- Columns: First name, Last name, Email.
- Actions:
  - **Add:** inline row or modal.
  - **Edit:** inline.
  - **Remove:** with confirmation. Removal is permanent (there's no "inactive" state for admins).
- School admin emails must be `@hse.k12.in.us`.
- Prevent removing yourself, or the last remaining admin.

### 4. App launcher
Two large buttons or cards:
- **Schedule Admin** opens /schedule in this app.
- **Royals Outreach Admin** opens royalsoutreach.com/admin in a new tab, marked as an external link.

## Schedule Admin (same features as today, new UI)
The Schedule app reads this data directly from MongoDB. **The data shapes must not change.** Only the UI is new. Sections:

1. **Main Schedules.** Edit the two rotating day schedules, **Royal** and **Gray**:
   - A list of periods, each with a name, start time and end time.
   - A lunch period has **B, C and D lunch** sub-times (start and end for each).
   - D lunch has a **Bag Pickup** start and end.
   - Actions:
     - **Save:** writes both schedules.
     - **Reset Cache:** swaps which day type (Royal or Gray) comes next. Show a confirmation, because this may affect the live app. This belongs to the old rotation system, so give it a small "Legacy" label and less prominence.
2. **Special Schedules.** Custom schedules for special days (assemblies, delays and so on):
   - A list of schedules, each with a Name and a Special Type, plus Create and Delete.
   - Editor:
     - Add, remove and reorder periods.
     - Each period has a name, start and end.
     - Toggles: **Is Passing Period** and **Is Lunch Period**.
     - A lunch period gets B, C and D lunch times.
     - Optional **Bag Drop-off** toggle on B lunch, with start and end.
     - Optional **Bag Pickup** toggle on D lunch, with start and end.
3. **Calendar.** This is the main tool:
   - **Month calendar:**
     - Each day is coloured by its computed day type (Blue, Gray, Special, Off Day or Weekend) and shows event chips in their event-type colour.
     - Pick a **date range** with a start and an end date. Today that's left-click and right-click, which needs a friendlier pattern.
     - Month navigation.
   - **Events** for the selected range:
     - List, create, edit and delete.
     - Fields:
       - Title, description, start date and end date.
       - Event type (coloured tag).
       - **Off Day** checkbox.
       - **Special Schedule** dropdown, picked from Special Schedules, or none.
   - **Event Types:**
     - Create, edit and delete.
     - Each type has a name and a colour.
   - **Day Calculator:**
     - For the selected range, choose whether the first school day is Blue or Gray.
     - It labels every day: weekends are Weekend, off days are Off Day, special-schedule days are Special, and other weekdays alternate Blue and Gray.
     - Show a preview list, then **Save**, which writes the day cache.
4. **Calendar Images.**
   - Upload an image with a name. It's compressed in the browser before upload.
   - List, rename or replace, and delete.
5. **Break Clock.** The countdown to the next break:
   - Break name, start date-time and end date-time, plus Save.
6. **Announcements.**
   - List, create and delete.
   - Fields: title, content and date.
7. **Events (legacy).** The old events system:
   - Title, start and end date, description and schedule name (special schedule).
   - A **No School** checkbox with "no school" text.

   The Schedule app now uses the Calendar's events, so keep this page but show it as "Legacy", last in the nav and visually de-emphasised.

## Data (for realistic mock content)
**HSE-SSOT (Neon Postgres)**
- `student_data`
  - student_id (6-digit)
  - fName, lName
  - email
  - grad_year
  - active (true/false)
  - source: `roster` or `manual`
  - added_by, added_at
  - last_upload_id
- `roster_uploads`
  - id
  - uploaded_at
  - uploaded_by
  - file_name
  - row_count
  - added_count
  - updated_count
  - deactivated_count
- `student_changes`
  - id
  - student_id
  - action: `manual_add`, `reactivate` or `correction`
  - changed_by
  - app
  - changed_at
  - details: old → new values, for example `{ "fName": ["Jon", "John"] }`
  - reviewed_at, reviewed_by
  - review outcome: approved, edited or reverted
- `school_admin_data`
  - admin_id
  - email
  - fName, lName
- `other_app_admin`
  - id
  - email
  - fName, lName

**Schedule (MongoDB):** Schedules, Special Schedules, Events2, EventTypes, DayCache, Images, Break Clock, Announcements, Events (legacy), RollingCache.

## Design notes
- This is a desktop-first admin tool, but it should still work on a tablet.
- Keep it clean and calm. Use the HSE Royals brand: royal blue as the primary colour, plus gray.
- Day-type colours on the calendar must be easy to tell apart, with a legend.
- Destructive or live-affecting actions need a confirmation:
  - Apply roster
  - Reset Cache
  - Delete schedule, event or admin
  - Revert change
- Every list needs empty, loading and error states. Successful saves show a short toast.
- Names always come as first name + last name. Initials and full names are derived from them.
