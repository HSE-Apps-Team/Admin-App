# Parity checklist: Schedule admin and login

Every feature that works on `master` (as of commit `154b70e`), the exact request it sends, and where it lives in the new UI. Each item is checked only after the new code was read side by side with the old code to confirm the same URL, method and body.

Shorthand: `JSON` means `headers: { "Content-Type": "application/json" }` and `body: JSON.stringify(...)`.

## Login and auth

- [ ] **Log in.** `POST /api/auth`, JSON `{ password }`. On 2xx it goes to `/`. Otherwise it shows `data.message` or "Invalid password". On a network error it shows "Authentication failed. Please try again." The new UI is a restyled `/login` with the same handler.
- [ ] **Route protection.** `src/middleware.js` is unchanged: it redirects to `/login` without the `adminToken` cookie and redirects `/login` to `/` with it.
- [ ] **Sign out (new).** `POST /api/logout` clears the `adminToken` cookie, then the page goes to `/login`. It lives in the user chip in the header.

## Bell Schedules (`/schedule`, old "Main Schedules")

- [ ] **Load.** `GET /api/schedule`. Shows every Schedules doc (`Type` "Royal" or "Gray"), labelled "Blue Day" or "Gray Day" in the UI only. Stored values are unchanged.
- [ ] **Edit period start and end.** Free-text inputs that mutate `data[i].startTime` and `data[i].endTime`. Period names are read only.
- [ ] **Edit lunch start and end.** Keys come from `Object.keys(period.lunchPeriods)` and mutate `lunchPeriods[key].startTime` and `endTime`.
- [ ] **Edit D lunch Bag Pickup.** Shown only when `lunchPeriods.D.bagPickup` exists. Mutates `bagPickup.startTime` and `endTime`.
- [ ] **Save.** `PUT /api/schedule`, JSON body = the full array from GET (the same object, mutated). Success toast "Schedule Successfully Saved!" on 200. It lives in the save bar at the bottom.
- [ ] **Reset Cache / Swap Days** (`GET /api/schedule/cache`): **archived.** The button is removed from the UI. The API route is untouched, and the old page is in `src/archive/schedule/index.jsx`.

## Special Schedules (`/schedule/special`)

- [ ] **Load.** `GET /api/schedule/special`.
- [ ] **New schedule.** Resets the editor to `{ Name: "Schedule Name", SpecialType: "Special Type", data: [] }`.
- [ ] **Select schedule.** Loads `schedules.find(_id)` into the editor.
- [ ] **Edit Name and SpecialType.** Mutates top-level `Name` and `SpecialType`.
- [ ] **Add period.** Appends `{ periodName: "Period Name", startTime: "8:30 AM", endTime: "1:30 PM" }`.
- [ ] **Edit periodName, startTime and endTime.**
- [ ] **Is Passing Period.** Sets `isPassing = checked` and `periodName = "Passing Period"`. It is disabled while the period has `lunchPeriods`.
- [ ] **Is Lunch Period.** Checking it sets `lunchPeriods = { B: { startTime: "8:30 AM", endTime: "1:30 PM" } }`. Unchecking sets `lunchPeriods = null`. It is disabled while `isPassing`.
- [ ] **Add lunch.** Adds the next of `["B","C","D"]` with `8:30 AM` to `1:30 PM`. It is disabled when all three exist and hidden when the period isn't a lunch.
- [ ] **Edit lunch start and end.**
- [ ] **Bag Drop off (B).** On sets `lunchPeriods.B.bagDropOff = { startTime: "11:50 AM", endTime: "11:53 AM" }`. Off deletes it. Its times are editable.
- [ ] **Bag Pickup (D).** On sets `lunchPeriods.D.bagPickup = { startTime: "1:23 PM", endTime: "1:26 PM" }`. Off deletes it. Its times are editable.
- [ ] **Save an existing schedule** (its `_id` is in the list). `PATCH /api/schedule/special`, JSON body = the whole selected schedule. Success toast on 200. The local list is updated (optimistically, as before).
- [ ] **Save a new schedule.** `POST /api/schedule/special`, JSON body = the whole selected schedule (no `_id`). When the response has `_id`, it shows a toast and appends `{ ...schedule, _id }` to the list.
- [ ] **Delete.** `DELETE /api/schedule/special`, JSON `{ _id }`. The list item is removed locally (as before). **New:** a confirmation modal first, and the delete button moves from the list row to the editor header ("Delete schedule").
- [ ] **No** remove or reorder for periods (as instructed).

## Announcements (`/schedule/announcements`)

- [ ] **Load.** `GET /api/schedule/announcements`.
- [ ] **Create.** `POST /api/schedule/announcements`, JSON `{ Date, Title, Content }`, where `Date = new Date(dateInput).toLocaleDateString("en-US", { timeZone: "UTC" })`. On `_id` in the response it shows a success toast, clears the form and appends to the list. Key order and values are the same as before.
- [ ] **Delete.** `DELETE /api/schedule/announcements/` (trailing slash, as before), JSON `{ id }`. Removes from the list on 200. **New:** a confirmation modal first.

## Calendar (`/schedule/calendar`)

### Month calendar
- [ ] **Month navigation.** Previous and next month (`new Date(y, m ± 1, 1)`).
- [ ] **Day cache for the month.** `GET /api/schedule/dayCache?month={1-12}&year={yyyy}` on month change and on refresh.
- [ ] **Events for the dots/chips.** `GET /api/schedule/events2` (no query) on month change and on refresh.
- [ ] **Event types for colors.** `GET /api/schedule/eventTypes` on month change and on refresh.
- [ ] **Left click** sets the start date. If the clicked day is after the end date, it swaps (start = old end, end = clicked).
- [ ] **Right click** sets the end date and suppresses the context menu. If the clicked day is before the start date, it swaps (end = old start, start = clicked).
- [ ] **Day cells** show the DayCache type (Blue, Gray, Special, OffDay shown as "Off Day", Weekend) and the events in their event type colours.
- [ ] **Leading and trailing days** from the adjacent months use the same `{day, month, year}` the old grid used.

### Day Calculator
- [ ] **Fetch events for the range.** `GET /api/schedule/events2?selectedDate=…&selectedEndDate=…` (built with `URLSearchParams` from the same values as before).
- [ ] **Start type** is a Blue Day / Gray Day toggle (`"Blue"` or `"Gray"`, default `"Blue"`).
- [ ] **Calculate and Save Days.** The same classification (Weekend, then OffDay if `offDay || isOffDay`, then Special if `specialSchedule !== false`, then alternating). The same range grouping. `POST /api/schedule/dayCache`, JSON `{ ranges }`. Then it shows "Saved!" and refreshes. The button is disabled while loading or when there are no dates.

### Events
- [ ] **List for the selected range.** `GET /api/schedule/events2?selectedDate={…}&selectedEndDate={…}` (the same string concatenation as before) on selection change and on refresh.
- [ ] **Click an event** to select its dates (`setSelectedDate(event.startDate)`, `setSelectedEndDate(event.endDate || event.startDate)`).
- [ ] **Create.** It requires an event type (toast if missing). `POST /api/schedule/events2`, JSON `{ ...newEvent, startDate, endDate }` with the same field set and fallbacks. The form resets afterwards, the same as before.
- [ ] **Edit.** `PUT /api/schedule/events2`, JSON `{ ...editingEvent, id: editingEvent._id }`. The event type is required.
- [ ] **Delete.** `DELETE /api/schedule/events2`, JSON `{ id }`. **New:** a confirmation modal first.
- [ ] **Form fields.** Title, description, start date, end date, Off Day (`isOffDay`), event type (stores the type's `name`), special schedule (stores `_id`, or `null` for none). Changing the date fields while creating updates the calendar selection, as before. While editing, they edit the event only.
- [ ] **Editing event dates follow the calendar selection** when the selection changes (the same effect as before).
- [ ] **Special schedules and event types for the dropdowns.** `GET /api/schedule/special` and `GET /api/schedule/eventTypes` on refresh.

### Event Types
- [ ] **Load.** `GET /api/schedule/eventTypes` (on mount).
- [ ] **Create.** `POST /api/schedule/eventTypes`, JSON `{ name, color }` (default color `#2196f3`).
- [ ] **Edit.** `PUT /api/schedule/eventTypes`, JSON `{ ...type, id: type._id }`.
- [ ] **Delete.** `DELETE /api/schedule/eventTypes`, JSON `{ id }`. **New:** a confirmation modal first.

### Image Manager
- [ ] **Load.** `GET /api/schedule/calendar`.
- [ ] **Choose a file.** The same client-side compression (max 1600px, JPEG 0.8) and the same error message, shown as a toast.
- [ ] **Upload.** It requires an image (toast if missing). `POST /api/schedule/calendar`, JSON `{ image, name }`. The 413 and error handling are the same, as toasts. The response object is appended to the list (as before).
- [ ] **Delete.** `DELETE /api/schedule/calendar`, JSON `{ id }`. **New:** a confirmation modal first.
- [ ] **No** rename or replace (the PUT is unused, as before).

### Break Clock
- [ ] **Load.** `GET /api/schedule/break` (the page also still calls `GET /api/schedule/calendar` on mount, as before).
- [ ] **Save.** `POST /api/schedule/break`, JSON `{ Start_Date, End_Date, title }`. On success it shows a toast. On error it shows a toast with `errorData.message`.

## Archived (not reachable in the UI; code in `src/archive/`)

- [ ] **Events (legacy).** `src/pages/schedule/events.jsx` moved to `src/archive/schedule/events.jsx`. It used `GET/POST/DELETE /api/schedule/events` and `GET /api/schedule/special`. The API is untouched.
- [ ] **Reset Cache.** `GET /api/schedule/cache`, button removed. The API is untouched.
- [ ] **Courses.** `src/pages/courses/*` moved to `src/archive/courses/`. The menu is removed. `/api/courses/*` and the data are untouched.
- [ ] **Old sidebar menu.** `src/menudata.js` moved to `src/archive/menudata.js`.
