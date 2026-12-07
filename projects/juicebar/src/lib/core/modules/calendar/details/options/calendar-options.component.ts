import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CalendarComponent,
  CardComponent,
  DateStruct,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {calendarIdOf, setCalendarCrumb, setCalendarPageHeader} from '../../calendar-shared';
import {CalendarService} from '../../calendar.service';
import {Calendar} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {DEFAULT_VALID_BEFORE, optionsUpdate, utcDay} from './calendar-options';


/**
 * The Options tab of an opened calendar: its name, slot duration, bookings per slot and early validation, and the first
 * and last day it is enabled, each on a month calendar in UTC. The form shows once the calendar is read; nothing shows
 * where it cannot be. "Save" is off while a required field is empty; it sends the options without a notice and, once
 * accepted, shows the name saved in the tab's and the page's header. Leaving the tab asks nothing.
 */
@Component({
  selector: 'app-calendar-options',
  templateUrl: './calendar-options.component.html',
  styleUrl: './calendar-options.component.scss',
  imports: [
    ReactiveFormsModule,
    CardComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    CalendarComponent,
    ButtonComponent,
    PromiseButtonDirective,
    CalendarTranslationPipe,
  ],
  providers: [CalendarTranslationPipe],
})
export class CalendarOptionsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly calendars = inject(CalendarService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(CalendarTranslationPipe);
  /** The calendar of the address; another calendar's address creates the tab anew */
  private readonly calendarId = calendarIdOf(this.route);
  /** The tab was closed: a late answer sets no header on the page opened since */
  private destroyed = false;

  protected readonly form = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: Validators.required}),
    slotSize: new FormControl<number | string | null>(null, Validators.required),
    slotVolume: new FormControl<number | string | null>(null, Validators.required),
    validBefore: new FormControl<number | string | null>(null),
    startdate: new FormControl<DateStruct | null>(null),
    enddate: new FormControl<DateStruct | null>(null),
  });
  private readonly status = toSignal(this.form.statusChanges, {initialValue: this.form.status});
  /** A required field is empty: "Save" is off */
  protected readonly incomplete = computed(() => this.status() !== 'VALID');
  /** The calendar as read; the form shows once it is */
  protected readonly calendar = signal<Calendar | null>(null);
  protected readonly saving = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    if (!this.calendarId) return;
    const result = await this.calendars.get(this.calendarId).catch(() => null);
    const calendar = result && result.success ? result.payload : null;
    // Where it cannot be read, the tab shows nothing and sets no header
    if (!calendar?._id || this.destroyed) return;
    this.form.reset({
      name: calendar.name ?? '',
      slotSize: calendar.slotSize ?? null,
      slotVolume: calendar.slotVolume ?? null,
      validBefore: calendar.validBefore ?? DEFAULT_VALID_BEFORE,
      startdate: utcDay(calendar.enabled?.from),
      enddate: utcDay(calendar.enabled?.to),
    });
    this.calendar.set(calendar);
    setCalendarCrumb(this.juicebox, this.i18n, calendar.name);
  }

  /** Sends the options; "Save" spins and is off until the backend answers */
  save(): void {
    const calendar = this.calendar();
    if (!calendar || this.form.invalid || this.saving()) return;
    this.saving.set(true);
    void this.store(calendar._id).finally(() => this.saving.set(false));
  }

  /**
   * The calendar as one object with its `_id`. Whatever the answer, no notice shows, nothing is read again and the
   * fields stay; once accepted, the tab's and the page's header show the name saved.
   */
  private async store(calendarId: string): Promise<void> {
    const value = this.form.getRawValue();
    const result = await this.calendars.update(optionsUpdate(calendarId, value)).catch(() => null);
    if (!result?.success || this.destroyed) return;
    // The name sent, also where the field was changed again while the save ran
    const name = value.name;
    setCalendarCrumb(this.juicebox, this.i18n, name);
    setCalendarPageHeader(this.juicebox, {_id: calendarId, name});
  }
}
