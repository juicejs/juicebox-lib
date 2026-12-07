# calendar — group `views` (View, Schedule, Exceptions)

## Files written
- `aim/juicebar/calendar/view/juicebar.calendar.view.aim` — View tab: Previous/Today/Next, Month/Week/Day, titles and locale (`de` for de_DE, else app default), Sunday week start, month grid (badge, dots, hover, dimmed days, today, weekend), week/day views (half-hour rows, blocks, overlap, time line), clicks, read of the months shown (`fetchBookings` id, 0, 10000, `from`/`to`), header; booking dialog incl. "Open customer" and shared use. Records BookingPeriod, BookingDialogData; Operation ReadShownBookings.
- `aim/juicebar/calendar/schedule/juicebar.calendar.schedule.aim` — Schedule tab (also with `calendarId` in a project page): days, "S:"/"V:", remove (no question, local splice), shared busy state, menu-bar Save (whole calendar), re-read after close vs dismiss, header "@profile"/"Schedule" then "Calendar (<name>)"; time dialog (pickers, parse, size/volume, payloads, alert "Invalid times").
- `aim/juicebar/calendar/exceptions/juicebar.calendar.exceptions.aim` — Exceptions tab (id from parent route `:id`): columns/formats, date order, client paging 10, stale page after re-read, delete question and UTC date rewrite, toasts, re-reads; "Add exception" dialog (inline date picker, two times, description, Create payload, no-date case).

## Old-frontend bugs (requirement in brackets)
Ruled 2026-12-04: all 16 fixed in the intents as `calendar-bugs.md` #14–#29 and the coordinator's specifics say; each changed requirement ends "(Fixed on the owner's ruling of 2026-12-04: …)". Reads now cover the whole months shown in one `fetchBookings` (e.g. December's grid: 1 Nov–31 Jan) on open, every Previous/Next/Today and every Month/Week/Day switch; Operation renamed ReadShownBookings. Schedule/Exceptions set only "Calendar (<name>)" after a successful read; the time dialog shows "Invalid times" as an error notice and stays open; the delete question uses the new key `schedule_exception`; the exception dialog is titled "Add exception".
1. `details/calendar/calendar-view.component.html:14-20` — "Today" has no `(viewDateChange)`: after Previous/Next to another month, Today shows today's period with the other month's bookings (CALVIEWREAD). Fix: read on Today too.
2. `details/calendar/calendar-view.component.ts:83-89` — reads only the view date's month: a week across two months, and the other months' days in the grid, show only that month's bookings (CALVIEWREAD). Fix: read the visible period.
3. `details/calendar/calendar-view.component.ts:49,97-98` — no success check: a failed calendar or bookings read throws; the bookings of the last read stay, and the header is never set when the first read fails (CALVIEWLOAD, CALVIEWHEAD). Fix: check `success` before using `payload`.
4. `details/calendar/booking-modal/booking-modal.component.html:67-77` — "@email:" field (key `email` missing) bound to `email`, which no caller sets: never shows (CALBKDLG). Fix: drop it, or pass the customer's email.
5. `details/schedule/calendar-schedule.component.ts:43-47` — header first "@profile" (key `profile` missing) with "Schedule" (CALSCHEDLOAD). Fix: drop the `navigationEvent` or use `calendar`.
6. `details/schedule/calendar-schedule.component.ts:61-68` — title set even when the read failed: "Calendar (undefined)" (CALSCHEDLOAD). Fix: set it only after a successful read.
7. `details/schedule/calendar-schedule.component.ts:71-80` — a removed time is spliced whatever the answer, also when refused (CALSCHEDREMOVE). Fix: splice only on success.
8. `details/schedule/calendar-schedule.component.ts:91-93` — `result.then` without a reject handler: Escape/click outside rejects unhandled, nothing re-read (CALSCHEDREREAD). Fix: re-read on dismiss too.
9. `details/schedule/add-time/add-time.component.ts:72,76` — any failed save shows the browser alert "Invalid times" (English only, also for a missing permission) and closes, losing the input (CALTIMESAVE). Fix: error notice, keep the dialog open (as billboards BBTIMESAVE was ruled).
10. `details/schedule/add-time/add-time.component.ts:46-49` — an emptied hour/minute makes the picker's value null: Save throws, nothing sent, no message (CALTIMESAVE). Fix: Save off while a time is incomplete.
11. `details/exceptions/calendar-exceptions.component.ts:45-49` — Exceptions tab sets header "@profile" with subject "Schedule" (copied from Schedule) (CALEXCLOAD). Fix: drop it or use `exceptions`.
12. `details/exceptions/calendar-exceptions.component.ts:63-70` — "Calendar (undefined)" when the read failed (CALEXCLOAD). Fix: as 6.
13. `details/exceptions/calendar-exceptions.component.ts:59,106-108` + `.html:80-85` — after a re-read `changePage(1)` shows page 1 but `page` is not reset: the pagination marks the old page (CALEXCPAGE). Fix: set `page = 1` too.
14. `details/exceptions/calendar-exceptions.component.ts:83` — subject key `schedule_exception` missing: "Are you sure you want to Delete @schedule_exception?" (CALEXCDEL). Fix: add the key to the dictionary (texts from the owner).
15. `details/exceptions/add-schedule-exceptions/add-schedule-exceptions.component.html:2` — title key `add_schedule_exception` missing ("@add_schedule_exception"); the dictionary has `add_schedule_exceptions` and `add_exception` (CALEXCDLG). Fix: use one of those.
16. `details/exceptions/add-schedule-exceptions/add-schedule-exceptions.component.ts:43-56` — no validators: no date (`time.date.year`) or an emptied picker throws; nothing sent, no message (CALEXCDLGSEND). Fix: Create off until a day and both times are set.

## Noted, not counted as bugs
- `to` is the last day of the last month shown at 00:00, of the same shape as the old (`new Date(year, month + 1, 0)`); what the backend makes of `from`/`to` is not encoded.
- "Open customer": old opened `/backend/main/entities/details/<id>` (production) or `/main/entities/details/<id>` (dev); AMG's copy uses its `backendUrl(...)` helper. Encoded as the lib's commerce does: `/main/entities/details/<id>` through the app's base address (commerce's code adds `/details-entity`).
- Weeks start on Sunday in every language, German included (the old never set a week start); the lib's own calendar must do the same.
- Exception delete rewrites the listed row's date in place before sending; west of UTC a refused delete leaves the row shown a day earlier until the next read.
- Toast titles "success"/"error" are the old keys shown raw (lowercase, untranslated).

## Labels missing from the dictionary or hard-coded
- Missing in the old (shown as `@key`): `email`, `profile`, `schedule_exception`, `add_schedule_exception`. After the rulings none shows: `email`/`profile` dropped, `add_exception` used, and `schedule_exception` must be added to the lib's calendar dictionary, copied from the old categories dictionary (en_GB "Schedule exception", de_DE, da_DK, hr_HR empty, sv_SE, fi_FI).
- Hard-coded English: "Invalid times" (now an error notice); "S:", "V:"; toasts "success", "error"; "Calendar (" + name + ")" composition; hour labels "12 AM"…"11 PM" (also in German); calendar titles/weekday names in `en-US` for every language but de_DE.
- Dictionary oddities: `open_customer` de_DE is "Open customer"; `no_data_to_display` de_DE is "Keine"; most hr_HR texts are empty, which the old pipe showed as `@key`.

## Dependencies the lib will need
- A month/week/day calendar view, to be built in the lib itself (owner, 2026-12-04) with the behaviour the View intent describes; the intent names no package.
- Lib pieces: `ui-components/datepicker/calendar.component.ts` (inline month picker with month/year selects), `ui-components/timepicker`, `data-table`, `paginator`, `core/shared/components/confirmation-dialog`, DialogService, SnackbarService, the header title service.
- `juicebar.entities.details` (customer page) for "Open customer"; project modules (old `bookingschedule`: guides' exceptions route, common calendar's booking dialog) use the Exceptions route, the Schedule's `calendarId` and the booking dialog.
