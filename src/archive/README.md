# Archived UI

These page components are kept so the code is easy to find later. They are outside `src/pages`, so Next.js does not build routes for them, and nothing in the app links to them. Their API routes (`src/pages/api/courses/*`, `/api/schedule/events`, `/api/schedule/cache`) and the MongoDB data are untouched.

| File | Was | Why archived |
|---|---|---|
| `courses/index.jsx`, `courses/diploma.jsx`, `courses/subjects.jsx` | `/courses`, `/courses/diploma`, `/courses/subjects` | The Courses app is discontinued. |
| `schedule/events.jsx` | `/schedule/events` ("Events OLD") | Replaced by the Calendar's events (`Events2`). |
| `schedule/main-schedules-with-reset-cache.jsx` | `/schedule` before the makeover | Kept for its "Swap Days" / Reset Cache button (`GET /api/schedule/cache`), which was removed from the UI. |
| `menudata.js` | The old sidebar menu | Replaced by the header nav and the Schedule tabs. |

The files are not built or linted, and their imports are left as they were.
