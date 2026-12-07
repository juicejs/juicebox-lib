import {formatDate} from '@angular/common';
import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute} from '@angular/router';
import {distinctUntilChanged, map, skip} from 'rxjs';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogService,
  IconComponent,
  PageEvent,
} from '../../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Result} from '../../../../shared/types/Result';
import {calendarIdOf, setCalendarCrumb} from '../../calendar-shared';
import {CalendarService} from '../../calendar.service';
import {CalendarException} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {CLOSED_OUTSIDE, ExceptionDialogComponent, ExceptionDialogData, ExceptionDialogResult} from './exception-dialog.component';

/** The exceptions shown to a page */
const PAGE_SIZE = 10;

/** Sent nothing: the backend gave no answer */
const NO_ANSWER = Symbol('no answer');

/** An exception as the table shows it */
export interface ExceptionRow {
  exception: CalendarException;
  /** The day in the browser's time zone, such as `24.12.2026` */
  date: string;
  from: string;
  to: string;
  description: string;
}

/** The exception's date as the old table showed it (`dd.MM.y`), its times and description as written */
export function exceptionRow(exception: CalendarException): ExceptionRow {
  return {
    exception,
    date: dayText(exception.date),
    from: exception.time?.from ?? '',
    to: exception.time?.to ?? '',
    description: exception.description ?? '',
  };
}

function dayText(date: CalendarException['date']): string {
  if (date == null || date === '') return '';
  try {
    return formatDate(date, 'dd.MM.y', 'en-US');
  } catch {
    return '';
  }
}

/** The calendar's exceptions, the earliest first */
function byDate(exceptions: CalendarException[]): CalendarException[] {
  return [...exceptions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

/**
 * The Exceptions tab: the calendar's exceptions, by date, ten to a page, paged on the page. "Add exception" opens its
 * dialog; each row's bin deletes the exception after a question. Nothing checks a permission. It shows the calendar of
 * its parent route's `:id`, so a project module can place it under a page of its own.
 */
@Component({
  selector: 'app-calendar-exceptions',
  templateUrl: './calendar-exceptions.component.html',
  styleUrl: './calendar-exceptions.component.scss',
  imports: [DataTableComponent, CellDefDirective, ButtonComponent, IconComponent, CalendarTranslationPipe],
  providers: [CalendarTranslationPipe],
})
export class CalendarExceptionsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly calendars = inject(CalendarService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(CalendarTranslationPipe);
  /** The calendar of the parent route's `:id`; a project's page may change it while the tab stays */
  private calendarId = calendarIdOf(this.route);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly pageSizeOptions = [PAGE_SIZE];
  /** No column sorts */
  protected readonly columns: ColumnConfig[] = [
    {key: 'date', label: this.label('date')},
    {key: 'from', label: this.label('time_from')},
    {key: 'to', label: this.label('time_to')},
    {key: 'description', label: this.label('description')},
    {key: 'actions', label: this.label('actions'), width: '96px', ellipsis: false},
  ];
  /** Until the calendar is read: the table shows a spinner instead of "No data to display" */
  protected readonly loading = signal(true);
  /** The pagination shows once the calendar has been read */
  protected readonly read = signal(false);
  /** The exceptions as last read, by date */
  private readonly exceptions = signal<CalendarException[]>([]);
  protected readonly count = computed(() => this.exceptions().length);
  protected readonly pageIndex = signal(0);
  protected readonly rows = computed(() => {
    const start = this.pageIndex() * PAGE_SIZE;
    return this.exceptions().slice(start, start + PAGE_SIZE).map(exceptionRow);
  });

  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
    // Another calendar in the address while the tab stays (a project's page may keep it): the tab shows that calendar
    this.route.parent?.paramMap
      .pipe(map(params => params.get('id')), distinctUntilChanged(), skip(1), takeUntilDestroyed())
      .subscribe(id => {
        this.calendarId = id;
        this.exceptions.set([]);
        this.pageIndex.set(0);
        this.read.set(false);
        this.loading.set(true);
        void this.load();
      });
  }

  ngOnInit(): Promise<void> {
    // "Add exception" in the workspace bar, as the lib's other tabs put their "Add"
    this.juicebox.setActionButtons([
      {title: String(this.i18n.transform('add_exception')), type: 'btn-primary', callback: () => this.addException()},
    ]);
    return this.load();
  }

  /** Another page of the exceptions read; nothing is read */
  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
  }

  /** "Add exception": the dialog; once it closes, other than by a click outside or Escape, the calendar is read again */
  addException(): void {
    if (!this.calendarId) return;
    const data: ExceptionDialogData = {calendarId: this.calendarId};
    this.dialog.open<ExceptionDialogComponent, ExceptionDialogData, ExceptionDialogResult>(ExceptionDialogComponent, {data})
      .closed.subscribe(result => {
        if (result !== CLOSED_OUTSIDE) void this.load();
      });
  }

  /** The bin: "Are you sure you want to Delete Schedule exception?" */
  delete(row: ExceptionRow): void {
    const data: ConfirmationDialogData = {
      action: this.label('delete'),
      subject: this.label('schedule_exception'),
      destructive: true,
    };
    this.dialog.open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {data})
      .closed.subscribe(confirmed => void this.answered(row.exception, confirmed === true));
  }

  /**
   * "Ok" sets the exception's date to 00:00 UTC of its day in the browser's time zone and sends it: a success shows
   * "success" and reads the calendar again; another answer shows and reads nothing. Not deleting, and no answer, read it
   * again.
   */
  private async answered(exception: CalendarException, confirmed: boolean): Promise<void> {
    if (!confirmed || !this.calendarId) return this.load();
    const day = new Date(exception.date);
    const exceptionToDelete: CalendarException = {
      ...exception,
      date: new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())),
    };
    // The listed exception takes that date, as the old tab set it on the row
    this.exceptions.update(listed => listed.map(shown => shown === exception ? exceptionToDelete : shown));
    const result: Result | false | null | typeof NO_ANSWER = await this.calendars
      .update({_id: this.calendarId, exceptionToDelete})
      .catch(() => NO_ANSWER);
    if (result === NO_ANSWER) return this.load();
    if (!result || !result.success) return;
    this.juicebox.showToast('success', this.label('success_as_written'));
    await this.load();
  }

  /**
   * Reads the calendar: where it is read, the table lists its exceptions by date from the first page and the header
   * shows "Calendar (<name>)"; otherwise the tab keeps what it listed and sets no header.
   */
  private async load(): Promise<void> {
    // A dialog closed after the tab is gone reads nothing
    if (this.destroyed) return;
    if (!this.calendarId) {
      this.loading.set(false);
      return;
    }
    const request = ++this.request;
    const result = await this.calendars.get(this.calendarId).catch(() => null);
    if (request !== this.request || this.destroyed) return;
    this.loading.set(false);
    const calendar = result?.success ? result.payload : null;
    if (!calendar) return;
    this.exceptions.set(byDate(Array.isArray(calendar.exceptions) ? calendar.exceptions : []));
    this.pageIndex.set(0);
    this.read.set(true);
    setCalendarCrumb(this.juicebox, this.i18n, calendar.name);
  }

  private label(key: string): string {
    return String(this.i18n.transform(key));
  }
}
