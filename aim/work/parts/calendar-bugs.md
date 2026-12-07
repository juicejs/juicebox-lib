# Calendar — old-frontend bugs (verified 2026-12-04)

Each was checked in the old code (`~/radni/juicebox/src/app/calendar`, master). The intents encode the old behaviour until the owner rules; the requirement key is in brackets.

## Listing and create dialog
1. Header location is the literal "calendar" (lower case, never translated) — `listing/calendar.listing.component.ts:52-56` (CALLISTHEAD). Fix: "Calendar" from the dictionary.
2. After the create dialog closes and after a delete, the listing reads with page size 10 whatever size is chosen — `listing/calendar.listing.component.ts:65,71` (CALLISTCREATE, CALLISTDELETE). Fix: the chosen size.
3. Name is required but its message checks `hasError('name')` (never set) and "Create" ignores validity: an empty name (or a cleared zone) is sent — `create/create.component.html:21`, `.ts:35-41` (CALCRTCHECK). Fix: mark the field, keep "Create" off until valid.
4. The zone choice has no label and its placeholder is "Name" — `create/create.component.html:35` (CALCRTFORM). Fix: no zone key exists → placeholder only, or a label key from the owner.

## Options tab
5. A `validBefore` of 0 shows as 15 and Save sends 15 — `details/update/calendar.update.view.ts:38-39` (CALOPTVALID). Fix: default only where it is missing.
6. "…in minutes::" — the dictionary text ends in a colon and the template adds one — `calendar.update.view.html:71` (CALOPTLOAD). Fix: drop the template colon.
7. Required fields' messages check keys never set (texts would be "@slotSize" …) and Save ignores validity — `calendar.update.view.html:28,46,63,80` (CALOPTCHECK). Fix: mark empty required fields, Save off while invalid.
8. The enabled days are shown with the browser's local date but written as midnight UTC: in a browser west of UTC, a day read back as that midnight shows the day before — `calendar.update.view.ts:47-53` vs `:78,85` (CALOPTDATES, CALOPTSAVE). Fix: read the day in UTC, as it is written.
9. The template reads `calendar.enabled.from` before the calendar is read (console error on first draw); a failed read breaks the tab — `calendar.update.view.ts:25,36` (CALOPTLOAD). Fix: show the form once read.
10. A month calendar without a day sends `startdate: null` / `enddate: null` in the payload — `calendar.update.view.ts:73-88` (CALOPTSAVE). Fix: never send the form's own keys.
11. After a rename and Save the header keeps the old name — `calendar.update.view.ts:61` (CALOPTSAVE, CALOPTHEAD). Fix: set it again after a successful save.

## Bookings tab
12. A booking without a customer shows "null null", a missing name part "undefined" — `details/bookings/booking.listing.component.html:47` (CALBOOKNOCUST). Fix: the parts that exist, empty when none.
13. The first header is hard-coded "Bookings" / "calendar Listing" — `booking.listing.component.ts:50-54` (CALBOOKHEAD). Fix: only "Calendar (<name>)".

## View tab and booking dialog
14. "Today" reads nothing: after moving to another month it shows today's period with that month's bookings — `details/calendar/calendar-view.component.html:14-20` (CALVIEWREAD). Fix: read on "Today" too.
15. Only the view date's month is read: a week across two months, and the other months' days in the month grid, miss their bookings — `calendar-view.component.ts:83-89` (CALVIEWREAD). Fix: read the period shown.
16. No success check on the reads: a failed read throws, the header is never set — `calendar-view.component.ts:49,97-98` (CALVIEWLOAD, CALVIEWHEAD). Fix: check the answer.
17. The dialog's "@email:" field can never show (nothing passes an email, the key is missing) — `booking-modal.component.html:67-77` (CALBKDLG). Fix: drop it.

## Schedule tab and time dialog
18. Header first "@profile" with "Schedule" (key `profile` missing) — `details/schedule/calendar-schedule.component.ts:43-47` (CALSCHEDLOAD). Fix: only "Calendar (<name>)".
19. "Calendar (undefined)" where the read failed — `calendar-schedule.component.ts:61-68` (CALSCHEDLOAD). Fix: set the header only after a read.
20. A removed time is taken off the list whatever the answer — `calendar-schedule.component.ts:71-80` (CALSCHEDREMOVE). Fix: only on success.
21. Closing the time dialog by Escape or a click outside reads nothing again (unhandled rejection) — `calendar-schedule.component.ts:91-93` (CALSCHEDREREAD). Fix: re-read on any close.
22. Any failed save shows the browser alert "Invalid times" (English, also for a missing permission) and closes the dialog, losing the input — `add-time/add-time.component.ts:72,76` (CALTIMESAVE). Fix: an error notice, dialog stays open (as billboards' time dialog was ruled).
23. An emptied hour or minute makes Save throw: nothing sent, no message — `add-time.component.ts:46-49` (CALTIMESAVE). Fix: Save off while a time is incomplete.

## Exceptions tab and dialog
24. Header "@profile" with "Schedule" (copied from Schedule) — `details/exceptions/calendar-exceptions.component.ts:45-49` (CALEXCLOAD). Fix: only "Calendar (<name>)".
25. "Calendar (undefined)" where the read failed — `calendar-exceptions.component.ts:63-70` (CALEXCLOAD). Fix: as 19.
26. After a re-read the table shows page 1 while the pagination marks the old page — `calendar-exceptions.component.ts:59,106-108` (CALEXCPAGE). Fix: back to page 1 in both.
27. The delete question reads "Are you sure you want to Delete @schedule_exception?" (key missing) — `calendar-exceptions.component.ts:83` (CALEXCDEL). Fix: a key (en_GB text from the owner, or the existing "exceptions"/"add_exception" wording).
28. The dialog's title is "@add_schedule_exception" (the dictionary has `add_schedule_exceptions` "Add schedule exceptions" and `add_exception` "Add exception") — `add-schedule-exceptions.component.html:2` (CALEXCDLG). Fix: use `add_exception`.
29. No checks: with no day chosen or an emptied time, Create throws — nothing sent, no message — `add-schedule-exceptions.component.ts:43-56` (CALEXCDLGSEND). Fix: Create off until a day and both times are set.
