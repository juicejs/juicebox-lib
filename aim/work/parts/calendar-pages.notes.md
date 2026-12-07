# calendar — pages (group `pages`)

## Files written
- `aim/juicebar/calendar/list/juicebar.calendar.list.aim` — listing (header, Create, re-read after the dialog with the size chosen, Name/Action columns, row → `/main/calendar/details/<id>`, delete after the lib's question, paging, sizes 10/20/30/50) and the create dialog (title, Name, zone choice with placeholder "Time zone", required checks with "Create" off, `create` payload, Cancel/×/Escape, busy button). Views CalendarList, CreateCalendarDialog; Operations CreateCalendar, DeleteCalendar.
- `aim/juicebar/calendar/options/juicebar.calendar.options.aim` — the opened calendar's page: its name as page header and the tab row (View CalendarDetails, satisfies root CALTABS/CALADDR) and the Options tab (fields, labels, placeholders, `validBefore` 15 where missing, two inline month calendars in UTC, required marks with "Save" off, `update` payload with `_id`/`enabled`, no notice, headers updated after a successful save). Views CalendarDetails, OptionsTab; Operation UpdateCalendarOptions; Record CalendarEnabledPeriod.
- `aim/juicebar/calendar/bookings/juicebar.calendar.bookings.aim` — Bookings tab (header once the calendar is read, columns and date format, customer name parts that exist, customer filter term, alert on row click, delete question, paging all at 10). View BookingsTab; Operation DeleteBooking; Records BookingListOptions, BookingFilterTerm.

## Checked, not a bug
- Create dialog zone choice (`create.component.html:30-40`): ng-select 8.3 `resolveNested` returns a non-object item as it is, so with `bindLabel`/`bindValue` "name" each plain string is its own label and value. The field shows "Europe/Berlin" (preselected via `[(ngModel)]="zone"`), the list shows the zone names, and a pick gives the zone string. Clearing (×) gives null.

## Old-frontend bugs — all ruled and fixed (owner, 2026-12-04)
Bugs 1–13 below (numbering as in `calendar-bugs.md`) are encoded as fixed, each requirement ending "(Fixed on the owner's ruling of 2026-12-04: …)"; Tests updated.
1. Listing header "calendar" → "Calendar" (`calendar` key) with "Calendar Listing" (CALLISTHEAD).
2. Re-reads after the dialog and after a delete use the page size chosen, not 10 (CALLISTCREATE, CALLISTDELETE).
3. Create: Name and zone required; Name marked once touched and empty, no message text; "Create" off while invalid (CALCRTCHECK).
4. Zone choice: still no label; placeholder "Time zone", new key `time_zone`, en_GB only (CALCRTFORM).
5. `validBefore` 15 only where null/missing; 0 shows 0 (CALOPTVALID).
6. Template colon dropped: "…in minutes:" (CALOPTLOAD).
7. Options: Name, slot size, slot volume marked once touched and empty, no message texts; "Save" off while one is empty (CALOPTCHECK).
8. Enabled days shown in UTC, as written (CALOPTDATES).
9. Form shows once the calendar is read; a failed read shows nothing and sets no header (CALOPTLOAD).
10. No `startdate`/`enddate` sent; `enabled` holds only the days marked, left out where none (CALOPTSAVE).
11. After a successful save the tab's header and the page header show the new name (CALOPTSAVE, CALOPTHEAD).
12. Customer cell: first and last name that exist, space-separated; empty without a customer (CALBOOKNOCUST).
13. Bookings sets only "Calendar (<name>)" once read; no first "Bookings"/"calendar Listing" (CALBOOKHEAD).

## Other rulings (2026-12-04)
- Bookings row click keeps the browser alert "Sorry not implemented" (CALBOOKOPEN, unchanged).
- Listing delete now asks in the lib's confirmation dialog: "Are you sure you want to Delete Calendar?" (shared `are_you_sure` + calendar `delete` as action + `calendar` as subject), no title, "Cancel"/"Ok"; Cancel, × and Escape delete nothing (CALLISTDELETE, Operation DeleteCalendar Expects).
- CalendarDetails reads the calendar (`calendar#get`) and shows its name as the page header over the tabs, none where it cannot be read, as BBDETPAGE; tabs keep their own "Calendar (<name>)"; an accepted Options save updates it (CALOPTTABS, CALOPTSAVE).
- CalendarDetails' Actions now link all five tabs (View, Options, Bookings, Schedule, Exceptions).

## Labels
- All tab/column/field labels are in the calendar dictionary, plus the new key `time_zone` ("Time zone", en_GB only). The old missing keys `slotSize`, `slotVolume`, `validBefore` are no longer used.
- Hard-coded English: alert "Sorry not implemented", "No data to display" (datatable default), the zone names "Europe/Berlin"/"Africa/Casablanca".
- From other dictionaries: "No results found" (global `no_results_found`, ng-select), "Are you sure you want to", "Cancel"/"Ok" (shared dictionary, confirmation dialog), "Missing Permission" (global handler); datepicker month/weekday short names from `CustomDatepickerI18n`.

## Dependencies the lib will need
- `calendar` gateway calls as the old service has them: `fetch(page, size, {})`, `create(name, zone)`, `delete(id)`, `get(id)`, `update(calendar)`, `fetchBookings(calendarId, page, size, options)`, `removeBookingFromCalendar(calendarId, bookingId)` (old method `removeBooking`).
- `PageSizeSelectorComponent`, the lib paginator, `ConfirmationDialogComponent`, `app-select` (searchable, clearable, "No results found"), an inline month calendar (`ui-components/datepicker/calendar.component.ts`, with month/year selects), the global "Missing Permission" handler, `juicebar.entities#Record:Customer` for the customer column.
