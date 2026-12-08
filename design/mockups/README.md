# HSE Admin mockups

These are the approved mockups for the HSE Admin overhaul. They are design references, not code to ship.

| File | Screen |
|---|---|
| `01-home.mockup.html` | Home (`/`): shortcuts, Review student changes, Student roster, Admins |
| `02-schedule-calendar.mockup.html` | Schedule App › Calendar (`/schedule/calendar`) |
| `03-schedule-bell-schedules.mockup.html` | Schedule App › Bell Schedules (`/schedule`) |
| `04-schedule-special-schedules.mockup.html` | Schedule App › Special Schedules (`/schedule/special`) |
| `05-schedule-announcements.mockup.html` | Schedule App › Announcements (`/schedule/announcements`) |

Live canvas (owner only): https://claude.ai/artifact/Vr8Yc86GGHDNHxywAAkBBa

## How to read these files

Each file is a template from a design tool, so it will not render correctly if you just open it in a browser. Read it as source:

* Layout, colors, spacing, radii and copy are all inline `style="…"` attributes on plain HTML.
* `{{name}}` is a value filled in from `renderVals()` in the `<script type="text/x-dc">` block at the bottom of each file. That block holds the mock data (sample students, events, times). Treat it as example data only.
* `<sc-for list="{{items}}" as="item">` repeats its contents for each item. `<sc-if value="{{flag}}">` shows its contents only when the flag is true.
* `<x-dc>` and `<helmet>` are wrapper tags for the design tool. Ignore them.
* Icons are Bootstrap Icons class names (`bi bi-calendar3`). Font is Poppins.
* Logos are in `assets/`.

## Design tokens used across the mockups

| Token | Value | Use |
|---|---|---|
| Royal blue | `#164998` | Header band, primary buttons, links, headings accents |
| Navy | `#0B264F` | Headings, dark cards (Break Clock, selected range) |
| Real red | `#D10F2F` | Header stripe, the most important action on a screen, review count, destructive emphasis |
| Dark red text | `#B00D28` | Delete and Undo text and icons |
| Page background | `#F7F8FA` | Behind all cards |
| Card | `#FFFFFF`, radius 18px, no border | Every section |
| Light blue tint | `#EAF1F8` | Secondary buttons, avatars, selected list items |
| Body text | `#1B2333` | |
| Muted text | `#5B6475` | Helper text and meta lines |
| Field border | `#C8CCD3`, radius 9px | Inputs and selects |
| Divider | `#EEF0F3` | Row separators |

Day type colors on the calendar (fill / text / border):

| Day type | Fill | Text | Border |
|---|---|---|---|
| Blue | `#DCE7F7` | `#164998` | `#9DB4D8` |
| Gray | `#E6E7EA` | `#3C4556` | `#B9BDC4` |
| Special | `#DDF1E2` | `#1E6B35` | `#8FCB9F` |
| Off Day | `#FCE0E5` | `#B00D28` | `#EFA3B0` |
| Weekend | `#FFFFFF` | `#94989D` | `#E3E6EB` |
