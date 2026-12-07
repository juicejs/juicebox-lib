import {Component, computed, DestroyRef, inject, input, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed, toObservable} from '@angular/core/rxjs-interop';
import {ActivatedRoute} from '@angular/router';
import {EMPTY, merge, skip} from 'rxjs';
import {ButtonComponent, DialogService, IconComponent} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Result} from '../../../../shared/types/Result';
import {calendarIdOf, setCalendarCrumb} from '../../calendar-shared';
import {CalendarService} from '../../calendar.service';
import {Calendar, CalendarTime, CalendarUpdate, Weekday, WEEKDAYS} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {TimeDialogComponent, TimeDialogData} from './time-dialog.component';

/** A time of a day as the tab shows it: its "S: <size>" and "V: <volume>" where it has them */
interface ScheduleTime {
  time: CalendarTime;
  size: string | null;
  volume: string | null;
}

interface ScheduleDay {
  key: Weekday;
  label: string;
  times: ScheduleTime[];
}

/**
 * The Schedule tab: the calendar's times per weekday, Monday to Sunday. "Add" and a time's pencil open the time dialog,
 * after which the calendar is read again, however the dialog closed; the bin removes a time at once, without a question.
 * "Save" sends the whole calendar as read. Nothing checks a permission. A project's page can place the tab and give it
 * a calendar's id (`calendarId`); otherwise it shows the calendar of its parent route's `:id`.
 */
@Component({
  selector: 'app-calendar-schedule',
  templateUrl: './calendar-schedule.component.html',
  styleUrl: './calendar-schedule.component.scss',
  imports: [ButtonComponent, IconComponent, CalendarTranslationPipe],
  providers: [CalendarTranslationPipe],
})
export class CalendarScheduleComponent implements OnInit {
  /** The calendar a project's page shows; the tab then reads it instead of the address's */
  readonly calendarId = input<string | null>(null);

  private readonly route = inject(ActivatedRoute);
  private readonly calendars = inject(CalendarService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(CalendarTranslationPipe);

  /** The calendar as last read, with the times removed since taken out; none until it is read */
  private readonly calendar = signal<Calendar | null>(null);
  protected readonly days = computed<ScheduleDay[]>(() => {
    const availability = this.calendar()?.availability;
    const size = String(this.i18n.transform('slot_size_short'));
    const volume = String(this.i18n.transform('slot_volume_short'));
    return WEEKDAYS.map(day => {
      const times = availability?.[day];
      return {
        key: day,
        label: String(this.i18n.transform(day)),
        times: (Array.isArray(times) ? times : []).map(time => ({
          time,
          // Shown where it is set and not 0
          size: time.size ? `${size} ${time.size}` : null,
          volume: time.volume ? `${volume} ${time.volume}` : null,
        })),
      };
    });
  });
  /** While a removal or "Save" is sent, "Save", every pencil and every bin spin and are off */
  private readonly sending = signal(0);
  protected readonly busy = computed(() => this.sending() > 0);

  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;
  /** Readings sent and not answered yet */
  private reading = 0;
  /** The calendar the tab reads; another one given or in the address is shown afresh */
  private shownCalendarId: string | null = null;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
    // Another calendar given by a project's page, or in the address while the tab stays: the tab shows that calendar
    merge(toObservable(this.calendarId).pipe(skip(1)), this.route.parent?.paramMap.pipe(skip(1)) ?? EMPTY)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (this.shownId() === this.shownCalendarId) return;
        this.calendar.set(null);
        void this.load();
      });
  }

  ngOnInit(): Promise<void> {
    return this.load();
  }

  /** "Add" under a day, or a time's pencil: "Add Time - <day>" or "Edit Time - <day>"; however it closes, the calendar is read again */
  openTime(weekday: Weekday, time?: CalendarTime): void {
    const calendarId = this.calendar()?._id ?? this.shownId();
    if (!calendarId) return;
    const data: TimeDialogData = {calendarId, weekday, time};
    this.dialog.open<TimeDialogComponent, TimeDialogData, boolean>(TimeDialogComponent, {data})
      .closed.subscribe(() => void this.load());
  }

  /**
   * The bin: sends the time as listed, without a question, and takes it off the day where the answer is a success. No
   * notice; the calendar is not read again.
   */
  async removeTime(weekday: Weekday, time: CalendarTime): Promise<void> {
    const calendar = this.calendar();
    if (!calendar) return;
    const result = await this.send({_id: calendar._id, removeTime: time, weekday});
    if (!result?.success || this.destroyed) return;
    // By its values: a reading answered meanwhile lists the same time as another object
    this.calendar.update(shown => shown?._id === calendar._id ? {
      ...shown,
      availability: {...shown.availability, [weekday]: withoutFirst(shown.availability?.[weekday] ?? [], time)},
    } : shown);
    // A reading sent before the removal was taken may still list the time: read again
    if (this.reading > 0) void this.load();
  }

  /** "Save": the calendar as read, every field it was read with, the times removed since taken out. No notice, no reading. */
  async save(): Promise<void> {
    const calendar = this.calendar();
    if (!calendar) return;
    await this.send(calendar);
  }

  private async send(change: CalendarUpdate): Promise<Result | null> {
    this.sending.update(count => count + 1);
    try {
      return await this.calendars.update(change).catch(() => null);
    } finally {
      this.sending.update(count => count - 1);
    }
  }

  /**
   * Reads the calendar: where it is read, the tab shows it and the header shows "Calendar (<name>)"; otherwise the tab
   * keeps what it showed and sets no header.
   */
  private async load(): Promise<void> {
    const calendarId = this.shownId();
    this.shownCalendarId = calendarId;
    // A dialog closed after the tab is gone reads nothing
    if (!calendarId || this.destroyed) return;
    const request = ++this.request;
    this.reading++;
    const result = await this.calendars.get(calendarId).catch(() => null).finally(() => this.reading--);
    if (request !== this.request || this.destroyed) return;
    const calendar = result?.success ? result.payload : null;
    if (!calendar) return;
    this.calendar.set(calendar);
    setCalendarCrumb(this.juicebox, this.i18n, calendar.name);
  }

  /** The calendar a project's page gives, else the one of the address */
  private shownId(): string | null {
    return this.calendarId() ?? calendarIdOf(this.route);
  }
}

/** The times without the first one with the same from, to, size and volume */
function withoutFirst(times: CalendarTime[], removed: CalendarTime): CalendarTime[] {
  const index = times.findIndex(time => time.from === removed.from && time.to === removed.to
    && (time.size ?? null) === (removed.size ?? null) && (time.volume ?? null) === (removed.volume ?? null));
  return index < 0 ? times : times.filter((_, i) => i !== index);
}
