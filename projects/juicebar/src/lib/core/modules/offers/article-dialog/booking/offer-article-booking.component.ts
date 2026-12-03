import {DatePipe} from '@angular/common';
import {Component, computed, forwardRef, inject, OnInit, signal} from '@angular/core';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogService,
  FormFieldComponent,
  IconComponent,
  InputDirective,
  LabelComponent,
  TooltipDirective,
} from '../../../../../ui-components';
import {
  ConfirmationDialogComponent,
  ConfirmationDialogData,
} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {CalendarException, CalendarTime} from '../../offers.types';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {OfferArticleCallsService, StoredCalendar} from '../offer-article-calls.service';
import {AddScheduleExceptionData, AddScheduleExceptionDialogComponent} from './add-schedule-exception-dialog.component';
import {AddTimeData, AddTimeDialogComponent, BookingDialogResult, CLOSED_OUTSIDE} from './add-time-dialog.component';

/** The weekdays, as the calendar keeps their times */
export const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

/** Until the calendar is read, and where it is not found: no times, no exceptions and 0 for the slots */
const NO_CALENDAR: StoredCalendar = {id: '', slotSize: 0, slotVolume: 0};

/**
 * The Booking tab of "Edit article", for an article of type `calendar`: the booking calendar the article names in
 * `attributes.calendar_id`, read when the tab opens. Staff add and change a weekday's times in a small dialog, save the
 * slot size and volume with the tab's own "Save", add an exception in its dialog and delete one after a question;
 * every change goes to the calendar at once. The dialog shows no footer on this tab.
 */
@Component({
  selector: 'app-offer-article-booking',
  templateUrl: './offer-article-booking.component.html',
  styleUrl: './offer-article-booking.component.scss',
  imports: [
    DataTableComponent,
    CellDefDirective,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    PromiseButtonDirective,
    DatePipe,
    OffersTranslationPipe,
  ],
  providers: [
    OffersTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleBookingComponent)},
  ],
})
export class OfferArticleBookingComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly calls = inject(OfferArticleCallsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(OffersTranslationPipe);

  private readonly calendar = signal<StoredCalendar>(NO_CALENDAR);
  /** The weekdays with the calendar's times of each, in the calendar's order */
  protected readonly days = computed(() => {
    const availability = this.calendar().availability ?? {};
    return WEEKDAYS.map(day => ({day, times: (availability[day] ?? []) as CalendarTime[]}));
  });
  protected readonly exceptions = computed<CalendarException[]>(() => this.calendar().exceptions ?? []);
  /** The slot fields, as typed (a text) or as read */
  protected readonly slotSize = signal<unknown>(0);
  protected readonly slotVolume = signal<unknown>(0);
  protected readonly slotsPromise = signal<Promise<void> | null>(null);
  protected readonly columns: ColumnConfig[] = [
    {key: 'date', label: this.i18n.transform('date')},
    {key: 'time.from', label: this.i18n.transform('time_from')},
    {key: 'time.to', label: this.i18n.transform('time_to')},
    {key: 'description', label: this.i18n.transform('description')},
    {key: 'actions', label: this.i18n.transform('actions'), width: '96px', align: 'right', ellipsis: false},
  ];
  /** Reads can overlap (a time saved while the calendar is read): only the latest one's answer counts */
  private reads = 0;

  ngOnInit(): void {
    void this.read();
  }

  /** The dialog shows no footer on this tab: every change is sent at once */
  async save(): Promise<void> {}

  /** "Add" under a weekday, or "Edit" on one of its times; the calendar is read again unless closed from outside */
  protected addTime(weekday: string, time?: CalendarTime): void {
    const calendarId = this.calendarId();
    this.dialog
      .open<AddTimeDialogComponent, AddTimeData, BookingDialogResult>(AddTimeDialogComponent, {
        data: {calendarId, weekday, ...(time ? {time} : {})},
        width: '640px',
      })
      .closed.subscribe(result => {
        if (result !== CLOSED_OUTSIDE) void this.read();
      });
  }

  /** "Add exception"; the calendar is read again unless the dialog was closed from outside */
  protected addException(): void {
    this.dialog
      .open<AddScheduleExceptionDialogComponent, AddScheduleExceptionData, BookingDialogResult>(
        AddScheduleExceptionDialogComponent, {data: {calendarId: this.calendarId()}, width: '560px'})
      .closed.subscribe(result => {
        if (result !== CLOSED_OUTSIDE) void this.read();
      });
  }

  /** The tab's "Save": the slot size and volume as given; no notice, and the calendar is not read again */
  protected saveSlots(): void {
    const params = {slotSize: this.slotSize(), slotVolume: this.slotVolume()};
    this.slotsPromise.set(this.calls.updateCalendar(this.calendarId(), params).then(() => undefined, () => undefined));
  }

  /** Asks first; "Ok" removes the exception, anything else reads the calendar again */
  protected deleteException(exception: CalendarException): void {
    this.dialog
      .open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {
        data: {subject: this.i18n.transform('booking_schedule_exception'), destructive: true},
      })
      .closed.subscribe(confirmed => {
        if (confirmed) void this.removeException(exception);
        else void this.read();
      });
  }

  protected setSlotSize(event: Event): void {
    this.slotSize.set((event.target as HTMLInputElement).value);
  }

  protected setSlotVolume(event: Event): void {
    this.slotVolume.set((event.target as HTMLInputElement).value);
  }

  private async removeException(exception: CalendarException): Promise<void> {
    const result = await this.calls.updateCalendar(this.calendarId(), {exceptionToDelete: exception}).catch(() => null);
    if (!result?.success) return;
    this.juicebox.showToast('success', this.i18n.transform('booking_success'));
    await this.read();
  }

  /** The calendar the article names; where it is not found, 0 for the slots */
  private async read(): Promise<void> {
    const read = ++this.reads;
    const calendarId = this.context.article()?.attributes?.['calendar_id'];
    const result = await this.calls.getCalendar(calendarId).catch(() => null);
    if (read !== this.reads) return;
    if (result?.success && result.calendar) {
      this.calendar.set(result.calendar);
      this.slotSize.set(result.calendar.slotSize);
      this.slotVolume.set(result.calendar.slotVolume);
    } else {
      this.slotSize.set(0);
      this.slotVolume.set(0);
    }
  }

  private calendarId(): string {
    return this.calendar()._id as string;
  }
}
