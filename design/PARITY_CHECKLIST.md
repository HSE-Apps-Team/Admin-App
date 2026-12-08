# Parity checklist: Schedule admin and login

Every feature that works on `master` (as of commit `154b70e`), the exact request it sends, and where it lives in the new UI. Each item is checked only after the new code was read side by side with the old code to confirm the same URL, method and body.

Shorthand: `JSON` means `headers: { "Content-Type": "application/json" }` and `body: JSON.stringify(...)`.

## Login and auth

- [x] **Log in.** `POST /api/auth`, JSON `{ password }`. On 2xx it goes to `/`. Otherwise it shows `data.message` or "Invalid password". On a network error it shows "Authentication failed. Please try again." The new UI is a restyled `/login` with the same handler.
- [x] **Route protection.** `src/middleware.js` is unchanged: it redirects to `/login` without the `adminToken` cookie and redirects `/login` to `/` with it.
- [x] **Sign out (new).** `POST /api/logout` clears the `adminToken` cookie, then the page goes to `/login`. It lives in the user chip in the header.

## Bell Schedules (`/schedule`, old "Main Schedules")

- [x] **Load.** `GET /api/schedule`. Shows every Schedules doc (`Type` "Royal" or "Gray"), labelled "Blue Day" or "Gray Day" in the UI only. Stored values are unchanged.
- [x] **Edit period start and end.** Free-text inputs that mutate `data[i].startTime` and `data[i].endTime`. Period names are read only.
- [x] **Edit lunch start and end.** Keys come from `Object.keys(period.lunchPeriods)` and mutate `lunchPeriods[key].startTime` and `endTime`.
- [x] **Edit D lunch Bag Pickup.** Shown only when `lunchPeriods.D.bagPickup` exists. Mutates `bagPickup.startTime` and `endTime`.
- [x] **Save.** `PUT /api/schedule`, JSON body = the full array from GET (the same object, mutated). Success toast "Schedule Successfully Saved!" on 200. It lives in the save bar at the bottom.
- [x] **Reset Cache / Swap Days** (`GET /api/schedule/cache`): **archived.** The button is removed from the UI. The API route is untouched, and the old page is in `src/archive/schedule/index.jsx`.

## Special Schedules (`/schedule/special`)

- [x] **Load.** `GET /api/schedule/special`.
- [x] **New schedule.** Resets the editor to `{ Name: "Schedule Name", SpecialType: "Special Type", data: [] }`.
- [x] **Select schedule.** Loads `schedules.find(_id)` into the editor.
- [x] **Edit Name and SpecialType.** Mutates top-level `Name` and `SpecialType`.
- [x] **Add period.** Appends `{ periodName: "Period Name", startTime: "8:30 AM", endTime: "1:30 PM" }`.
- [x] **Edit periodName, startTime and endTime.**
- [x] **Is Passing Period.** Sets `isPassing = checked` and `periodName = "Passing Period"`. It is disabled while the period has `lunchPeriods`.
- [x] **Is Lunch Period.** Checking it sets `lunchPeriods = { B: { startTime: "8:30 AM", endTime: "1:30 PM" } }`. Unchecking sets `lunchPeriods = null`. It is disabled while `isPassing`.
- [x] **Add lunch.** Adds the next of `["B","C","D"]` with `8:30 AM` to `1:30 PM`. It is disabled when all three exist and hidden when the period isn't a lunch.
- [x] **Edit lunch start and end.**
- [x] **Bag Drop off (B).** On sets `lunchPeriods.B.bagDropOff = { startTime: "11:50 AM", endTime: "11:53 AM" }`. Off deletes it. Its times are editable.
- [x] **Bag Pickup (D).** On sets `lunchPeriods.D.bagPickup = { startTime: "1:23 PM", endTime: "1:26 PM" }`. Off deletes it. Its times are editable.
- [x] **Save an existing schedule** (its `_id` is in the list). `PATCH /api/schedule/special`, JSON body = the whole selected schedule. Success toast on 200. The local list is updated (optimistically, as before).
- [x] **Save a new schedule.** `POST /api/schedule/special`, JSON body = the whole selected schedule (no `_id`). When the response has `_id`, it shows a toast and appends `{ ...schedule, _id }` to the list.
- [x] **Delete.** `DELETE /api/schedule/special`, JSON `{ _id }`. The list item is removed locally (as before). **New:** a confirmation modal first, and the delete button moves from the list row to the editor header ("Delete schedule").
- [x] **No** remove or reorder for periods (as instructed).

## Announcements (`/schedule/announcements`)

- [x] **Load.** `GET /api/schedule/announcements`.
- [x] **Create.** `POST /api/schedule/announcements`, JSON `{ Date, Title, Content }`, where `Date = new Date(dateInput).toLocaleDateString("en-US", { timeZone: "UTC" })`. On `_id` in the response it shows a success toast, clears the form and appends to the list. Key order and values are the same as before.
- [x] **Delete.** `DELETE /api/schedule/announcements/` (trailing slash, as before), JSON `{ id }`. Removes from the list on 200. **New:** a confirmation modal first.

## Calendar (`/schedule/calendar`)

### Month calendar
- [x] **Month navigation.** Previous and next month (`new Date(y, m ± 1, 1)`).
- [x] **Day cache for the month.** `GET /api/schedule/dayCache?month={1-12}&year={yyyy}` on month change and on refresh.
- [x] **Events for the dots/chips.** `GET /api/schedule/events2` (no query) on month change and on refresh.
- [x] **Event types for colors.** `GET /api/schedule/eventTypes` on month change and on refresh.
- [x] **Left click** sets the start date. If the clicked day is after the end date, it swaps (start = old end, end = clicked).
- [x] **Right click** sets the end date and suppresses the context menu. If the clicked day is before the start date, it swaps (end = old start, start = clicked).
- [x] **Day cells** show the DayCache type (Blue, Gray, Special, OffDay shown as "Off Day", Weekend) and the events in their event type colours.
- [x] **Leading and trailing days** from the adjacent months use the same `{day, month, year}` the old grid used.

### Day Calculator
- [x] **Fetch events for the range.** `GET /api/schedule/events2?selectedDate=…&selectedEndDate=…` (built with `URLSearchParams` from the same values as before).
- [x] **Start type** is a Blue Day / Gray Day toggle (`"Blue"` or `"Gray"`, default `"Blue"`).
- [x] **Calculate and Save Days.** The same classification (Weekend, then OffDay if `offDay || isOffDay`, then Special if `specialSchedule !== false`, then alternating). The same range grouping. `POST /api/schedule/dayCache`, JSON `{ ranges }`. Then it shows "Saved!" and refreshes. The button is disabled while loading or when there are no dates.

### Events
- [x] **List for the selected range.** `GET /api/schedule/events2?selectedDate={…}&selectedEndDate={…}` (the same string concatenation as before) on selection change and on refresh.
- [x] **Click an event** to select its dates (`setSelectedDate(event.startDate)`, `setSelectedEndDate(event.endDate || event.startDate)`).
- [x] **Create.** It requires an event type (toast if missing). `POST /api/schedule/events2`, JSON `{ ...newEvent, startDate, endDate }` with the same field set and fallbacks. The form resets afterwards, the same as before.
- [x] **Edit.** `PUT /api/schedule/events2`, JSON `{ ...editingEvent, id: editingEvent._id }`. The event type is required.
- [x] **Delete.** `DELETE /api/schedule/events2`, JSON `{ id }`. **New:** a confirmation modal first.
- [x] **Form fields.** Title, description, start date, end date, Off Day (`isOffDay`), event type (stores the type's `name`), special schedule (stores `_id`, or `null` for none). Changing the date fields while creating updates the calendar selection, as before. While editing, they edit the event only.
- [x] **Editing event dates follow the calendar selection** when the selection changes (the same effect as before).
- [x] **Special schedules and event types for the dropdowns.** `GET /api/schedule/special` and `GET /api/schedule/eventTypes` on refresh.

### Event Types
- [x] **Load.** `GET /api/schedule/eventTypes` (on mount).
- [x] **Create.** `POST /api/schedule/eventTypes`, JSON `{ name, color }` (default color `#2196f3`).
- [x] **Edit.** `PUT /api/schedule/eventTypes`, JSON `{ ...type, id: type._id }`.
- [x] **Delete.** `DELETE /api/schedule/eventTypes`, JSON `{ id }`. **New:** a confirmation modal first.

### Image Manager
- [x] **Load.** `GET /api/schedule/calendar`.
- [x] **Choose a file.** The same client-side compression (max 1600px, JPEG 0.8) and the same error message, shown as a toast.
- [x] **Upload.** It requires an image (toast if missing). `POST /api/schedule/calendar`, JSON `{ image, name }`. The 413 and error handling are the same, as toasts. The response object is appended to the list (as before).
- [x] **Delete.** `DELETE /api/schedule/calendar`, JSON `{ id }`. **New:** a confirmation modal first.
- [x] **No** rename or replace (the PUT is unused, as before).

### Break Clock
- [x] **Load.** `GET /api/schedule/break` (the page also still calls `GET /api/schedule/calendar` on mount, as before).
- [x] **Save.** `POST /api/schedule/break`, JSON `{ Start_Date, End_Date, title }`. On success it shows a toast. On error it shows a toast with `errorData.message`.

## Archived (not reachable in the UI; code in `src/archive/`)

- [x] **Events (legacy).** `src/pages/schedule/events.jsx` moved to `src/archive/schedule/events.jsx`. It used `GET/POST/DELETE /api/schedule/events` and `GET /api/schedule/special`. The API is untouched.
- [x] **Reset Cache.** `GET /api/schedule/cache`, button removed. The API is untouched.
- [x] **Courses.** `src/pages/courses/*` moved to `src/archive/courses/`. The menu is removed. `/api/courses/*` and the data are untouched.
- [x] **Old sidebar menu.** `src/menudata.js` moved to `src/archive/menudata.js`.

## How this was verified

- Every `fetch` in the new Schedule pages was compared with `master`. Same URLs (minus the archived `/api/schedule/cache`) and the same count of each method: 3 GET with an explicit method, 7 POST, 3 PUT, 1 PATCH, 5 DELETE. Each body was read side by side with the old handler.
- `src/pages/api/schedule/*` is untouched (`git diff master -- src/pages/api/schedule` is empty).
- `npm run build` and `npm run lint` pass.
- Not verified: clicking through against a live database. No test MongoDB was available, so nothing was written to any database.

## UI-only differences (same requests)

- Toasts replace `alert()`. Failed requests now show an error toast where the old page was silent.
- Confirmation modals now come before the special schedule, event, event type, image and announcement deletes.
- Special Schedules: delete now waits for the response before removing the row, then resets the editor to a blank new schedule. (The old trash icon also selected the deleted schedule, because the click bubbled to the row.) The Passing and Lunch checkboxes now show the stored state (they used to be uncontrolled), but the handlers and the values they store are unchanged.
- Bell Schedules: a Discard button reverts unsaved edits locally, and the save bar counts changed times.
- Calendar: the event form no longer renders the stray `event.*` tags that referenced an undefined variable. After an image upload, the name and file inputs clear. Day cells show event names, not just colored dots.
- Announcements: the list shows the newest first.
