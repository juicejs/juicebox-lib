import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogService,
  HeaderDefDirective,
  IconComponent,
  PageEvent,
  TooltipDirective,
} from '../../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {calendarIdOf, setCalendarCrumb} from '../../calendar-shared';
import {CalendarService} from '../../calendar.service';
import {Booking} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {bookingRow, customerTerm} from './calendar-bookings';
import {BookingFilterTerm, BookingListOptions} from '../../calendar.types';
import {BookingRow} from './calendar-bookings.types';

/** Every read asks for 10 bookings; there is no choice of page size */
const PAGE_SIZE = 10;

/**
 * The Bookings tab of an opened calendar: its bookings, 10 to a page, in the order answered, with their name, start,
 * end and customer. The customer column's header filters them; the bin takes a booking out after a question. A click
 * on a booking shows the browser's alert "Sorry not implemented", as the old tab did. Nothing shows a notice.
 */
@Component({
  selector: 'app-calendar-bookings',
  templateUrl: './calendar-bookings.component.html',
  styleUrl: './calendar-bookings.component.scss',
  imports: [
    DataTableComponent,
    CellDefDirective,
    HeaderDefDirective,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    CalendarTranslationPipe,
  ],
  providers: [CalendarTranslationPipe],
})
export class CalendarBookingsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly calendars = inject(CalendarService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(CalendarTranslationPipe);
  /** The tab was closed: a late answer sets no header and no rows */
  private destroyed = false;

  /** "Name", "Start", "End", the customer (its header is the filter) and "Action", of equal width; none sorts */
  protected readonly columns: ColumnConfig[] = [
    {key: 'title', label: this.label('name')},
    {key: 'start', label: this.label('start')},
    {key: 'end', label: this.label('end')},
    {key: 'customer', label: this.label('customer')},
    {key: 'actions', label: this.label('action'), ellipsis: false},
  ];
  protected readonly pageSize = PAGE_SIZE;
  protected readonly pageSizeOptions = [PAGE_SIZE];
  /** Until the bookings are read: the table shows a spinner instead of "No data to display" */
  protected readonly loading = signal(true);
  protected readonly page = signal(1);
  protected readonly count = signal(0);
  private readonly bookings = signal<Booking[]>([]);
  protected readonly rows = computed<BookingRow[]>(() => this.bookings().map(bookingRow));

  /** The id of the calendar as read; none where it cannot be read */
  private calendarId: string | null = null;
  /** The customer filter: none until text was typed, empty once the field was emptied */
  private filter: BookingFilterTerm[] | null = null;
  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  /** The calendar, then its first page of bookings; where it cannot be read, no header and no bookings */
  async ngOnInit(): Promise<void> {
    const id = calendarIdOf(this.route);
    const result = id ? await this.calendars.get(id).catch(() => null) : null;
    const calendar = result && result.success ? result.payload : null;
    if (this.destroyed) return;
    if (!calendar?._id) {
      this.loading.set(false);
      return;
    }
    this.calendarId = calendar._id;
    setCalendarCrumb(this.juicebox, this.i18n, calendar.name);
    await this.fetch();
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
    void this.fetch();
  }

  /**
   * A key released in the customer filter reads the first page with the text as the filter's one term, or with an
   * empty filter once the field was emptied. With the field and the filter both empty, nothing is read.
   */
  protected onFilter(term: string): void {
    if (!term && !this.filter?.length) return;
    this.filter = term ? [customerTerm(term)] : [];
    this.page.set(1);
    void this.fetch();
  }

  /** As the old tab: the browser's alert, nothing opens */
  protected open(): void {
    window.alert(this.label('sorry_not_implemented'));
  }

  /**
   * "Are you sure you want to delete this booking?"; "Ok" takes it out of the calendar and, whatever the backend
   * answers, reads the page shown again with the filter typed. No notice shows.
   */
  protected delete(row: BookingRow): void {
    const data: ConfirmationDialogData = {completeMessage: this.label('delete_booking'), destructive: true};
    this.dialog
      .open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {data})
      .closed.subscribe(async confirmed => {
        const calendarId = this.calendarId;
        if (!confirmed || !calendarId) return;
        await this.calendars.removeBooking(calendarId, row._id).catch(() => null);
        await this.fetch();
      });
  }

  /** What is sent with the page: the customer filter once text was typed in it */
  private options(): BookingListOptions {
    return this.filter ? {filter: this.filter} : {};
  }

  /** The page shown, 10 to a page; a refusal leaves the list as it is */
  private async fetch(): Promise<void> {
    const calendarId = this.calendarId;
    if (!calendarId) return;
    const request = ++this.request;
    const result = await this.calendars.fetchBookings(calendarId, this.page() - 1, PAGE_SIZE, this.options())
      .catch(() => null);
    if (request !== this.request || this.destroyed) return;
    this.loading.set(false);
    if (!result || !result.success) return;
    const items = result.payload?.items ?? [];
    const count = result.payload?.count ?? 0;
    // Fewer bookings than the page shown: the last page
    const lastPage = Math.max(Math.ceil(count / PAGE_SIZE), 1);
    if (!items.length && this.page() > lastPage) {
      this.page.set(lastPage);
      return this.fetch();
    }
    this.bookings.set(items);
    this.count.set(count);
  }

  private label(key: string): string {
    return String(this.i18n.transform(key));
  }
}
