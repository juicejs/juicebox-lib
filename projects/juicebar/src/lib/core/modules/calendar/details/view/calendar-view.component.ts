import {Component, computed, DestroyRef, inject, LOCALE_ID, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {ButtonComponent, DialogService, SegmentedComponent, SegmentedOption} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {calendarIdOf, setCalendarCrumb} from '../../calendar-shared';
import {CalendarService} from '../../calendar.service';
import {Calendar} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {BookingDialogComponent} from './booking-dialog.component';
import {
  bookingPeriod,
  calendarLocale,
  moveViewDate,
  startOfDay,
  toCalendarBooking,
  viewTitle,
} from './calendar-layout';
import {CalendarMonthViewComponent} from './calendar-month-view.component';
import {BookingDialogData, CalendarBooking, CalendarViewMode} from './calendar-view.types';
import {CalendarWeekViewComponent} from './calendar-week-view.component';

/** Every booking of the months shown comes in one page */
const BOOKINGS_PAGE_SIZE = 10000;
const MINUTE_MS = 60_000;

/**
 * The View tab: the calendar of the address and its bookings on a month, week or day calendar, opening on the month of
 * today. "Previous", "Today" and "Next" move the view date, "Month", "Week" and "Day" switch the view; after each the
 * bookings of the whole months shown are read again. Once the calendar is read the header shows "Calendar (<name>)";
 * where it can't be read, no bookings are read and no header is set. A click on a booking opens the booking dialog,
 * which reads nothing; closing it reads nothing either.
 */
@Component({
  selector: 'app-calendar-view',
  templateUrl: './calendar-view.component.html',
  styleUrl: './calendar-view.component.scss',
  imports: [ButtonComponent, SegmentedComponent, CalendarMonthViewComponent, CalendarWeekViewComponent, CalendarTranslationPipe],
  providers: [CalendarTranslationPipe],
})
export class CalendarViewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly calendars = inject(CalendarService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(CalendarTranslationPipe);

  /** The weekday and month names in German for an admin working in `de_DE`, else in the app's locale */
  protected readonly locale = calendarLocale(this.juicebox.getLanguage(), inject(LOCALE_ID));
  protected readonly viewOptions: SegmentedOption<CalendarViewMode>[] = (['month', 'week', 'day'] as const)
    .map(value => ({value, label: String(this.i18n.transform(value))}));

  protected readonly view = signal<CalendarViewMode>('month');
  protected readonly viewDate = signal(new Date());
  protected readonly title = computed(() => viewTitle(this.view(), this.viewDate(), this.locale));
  /** The bookings of the months last read */
  protected readonly bookings = signal<CalendarBooking[]>([]);
  /** The time, each minute, for the current time's line and for today's shade */
  protected readonly now = signal(new Date());
  protected readonly today = computed(() => startOfDay(this.now()), {equal: (left, right) => left.getTime() === right.getTime()});

  /** The calendar as read; until it is, nothing reads its bookings */
  private calendar: Calendar | null = null;
  /** Counts the reads of the bookings, so a slower older answer can't replace a newer one */
  private request = 0;
  private destroyed = false;

  constructor() {
    const clock = setInterval(() => this.now.set(new Date()), MINUTE_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(clock);
      this.destroyed = true;
      this.request++;
    });
  }

  async ngOnInit(): Promise<void> {
    const calendarId = calendarIdOf(this.route);
    if (!calendarId) return;
    const result = await this.calendars.get(calendarId).catch(() => null);
    if (this.destroyed || !result?.success || !result.payload) return;
    this.calendar = result.payload;
    setCalendarCrumb(this.juicebox, this.i18n, result.payload.name);
    await this.fetch();
  }

  protected previous(): void {
    this.moveTo(moveViewDate(this.view(), this.viewDate(), -1));
  }

  protected goToToday(): void {
    this.moveTo(startOfDay(new Date()));
  }

  protected next(): void {
    this.moveTo(moveViewDate(this.view(), this.viewDate(), 1));
  }

  /** "Month", "Week" and "Day" keep the view date */
  protected setView(view: CalendarViewMode | null): void {
    if (!view || view === this.view()) return;
    this.view.set(view);
    void this.fetch();
  }

  private moveTo(date: Date): void {
    this.viewDate.set(date);
    void this.fetch();
  }

  /**
   * The bookings of the whole months shown, in one call; the answer replaces the bookings shown. Where the read fails,
   * the bookings shown stay.
   */
  async fetch(): Promise<void> {
    const calendar = this.calendar;
    if (!calendar) return;
    const {from, to} = bookingPeriod(this.view(), this.viewDate());
    const request = ++this.request;
    const result = await this.calendars.fetchBookings(calendar._id, 0, BOOKINGS_PAGE_SIZE, {from, to}).catch(() => null);
    if (request !== this.request) return;
    const items = result?.success ? result.payload?.items : undefined;
    if (Array.isArray(items)) this.bookings.set(items.map(toCalendarBooking));
  }

  protected openBooking(booking: CalendarBooking): void {
    const {title, start, end, description, entity_id} = booking;
    this.dialog.open<BookingDialogComponent, BookingDialogData>(BookingDialogComponent, {
      data: {title, start, end, description, entity_id},
    });
  }
}
