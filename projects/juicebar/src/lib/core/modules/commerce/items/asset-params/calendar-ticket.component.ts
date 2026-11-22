import {DatePipe} from '@angular/common';
import {Component, computed, inject, input, OnInit, output, Pipe, PipeTransform, signal} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {
  DatepickerComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  ProgressSpinnerComponent,
  SelectComponent,
} from '../../../../../ui-components';
import {CommerceService} from '../../commerce.service';
import {AssetChoice, AssetRuleValue, AvailabilitySlot, Calendar, LedgerAsset, TimeSlot} from '../../commerce.types';
import {CommerceTranslationPipe} from '../../i18n/commerce.translation';

interface DateStruct {
  year: number;
  month: number;
  day: number;
}

/** The calendar's weekday names, as `Date.getDay()` numbers them */
const WEEKDAYS: Record<string, number> = {monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 0};

/** Whether a day of the date picker is marked as having tickets */
@Pipe({name: 'dayAvailable'})
export class DayAvailablePipe implements PipeTransform {
  transform(date: Date, available: (date: Date) => boolean): boolean {
    return available(date);
  }
}

/**
 * A calendar ticket's day, time and, for a group ticket, number of persons, as the old picker chose them: the days
 * with hours in the ticket's calendar are marked; with a slot rule's start day only that weekday can be chosen, within
 * the period the calendar is open; the chosen day's free time slots are read, the first chosen.
 */
@Component({
  selector: 'app-calendar-ticket',
  templateUrl: './calendar-ticket.component.html',
  styleUrl: './calendar-ticket.component.scss',
  imports: [
    ReactiveFormsModule,
    DatePipe,
    DatepickerComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    SelectComponent,
    OptionComponent,
    ProgressSpinnerComponent,
    DayAvailablePipe,
    CommerceTranslationPipe,
  ],
})
export class CalendarTicketComponent implements OnInit {
  private readonly service = inject(CommerceService);

  readonly asset = input.required<LedgerAsset>();
  readonly choice = output<AssetChoice>();

  protected readonly loading = signal(true);
  protected readonly date = new FormControl<DateStruct>(toStruct(new Date()), {nonNullable: true});
  private readonly calendar = signal<Calendar | null>(null);
  protected readonly timetable = signal<TimeSlot[]>([]);
  protected readonly selectedTime = signal<TimeSlot | null>(null);
  protected readonly selectedIndex = computed(() => {
    const index = this.timetable().indexOf(this.selectedTime()!);
    return index === -1 ? null : index;
  });
  private readonly rules = signal<{value?: AssetRuleValue} | null>(null);
  /** Set once the slot rule's start day limits the days that can be chosen */
  private readonly startDayRule = signal(false);
  protected readonly persons = signal(1);
  /** Counts the readings, so a slower older day's answer can't replace the day chosen last */
  private request = 0;
  protected readonly group = computed(() => this.asset().strategy?.key === 'group:tickets:calendar');
  protected readonly showTimes = computed(() => !!this.calendar() && !this.rules());

  /** The weekdays the calendar has hours on; only the slot's start day where the ticket has one */
  private readonly availableDays = computed<Array<number | undefined> | null>(() => {
    const availability = this.calendar()?.availability;
    if (!availability) return null;
    const days = Object.keys(availability).filter(day => availability[day]?.length).map(day => WEEKDAYS[day]);
    const startDay = this.asset().content?.slot?.value?.startDay;
    return startDay && days.length ? [days.find(day => day === startDay)] : days;
  });

  /** Inside the period the calendar is open, which ends `time_validation` days earlier */
  private readonly inOpenPeriod = computed(() => {
    const enabled = this.calendar()?.enabled;
    const validation = this.rules()?.value?.time_validation;
    return (date: Date): boolean => {
      const day = startOfDay(date);
      if (enabled?.from && day < startOfDay(new Date(enabled.from))) return false;
      if (enabled?.to) {
        const to = new Date(enabled.to);
        if (validation) to.setDate(to.getDate() - validation);
        if (day > startOfDay(to)) return false;
      }
      return true;
    };
  });

  /** With a start day, every day but that weekday in the open period can't be chosen */
  protected readonly markDisabled = computed<((date: Date) => boolean) | null>(() => {
    if (!this.startDayRule()) return null;
    const startDay = this.rules()?.value?.startDay;
    const inOpenPeriod = this.inOpenPeriod();
    return (date: Date) => !(weekdayOf(date) === startDay && inOpenPeriod(date));
  });

  /** The days marked as having tickets */
  protected readonly dayAvailable = computed(() => {
    const days = this.availableDays();
    const inOpenPeriod = this.inOpenPeriod();
    const startDay = this.startDayRule() ? this.rules()?.value?.startDay : undefined;
    return (date: Date): boolean => {
      if (!days || !inOpenPeriod(date)) return false;
      if (startDay !== undefined && weekdayOf(date) !== startDay) return false;
      return days.includes(date.getDay());
    };
  });

  async ngOnInit(): Promise<void> {
    const calendarId = this.asset().strategy?.params?.calendar;
    if (calendarId) {
      const result = await this.service.getCalendar(calendarId);
      if (result?.payload) this.calendar.set(result.payload);
    }
    await this.fetchAvailability(this.date.value);
    if (this.rules()?.value?.startDay) this.startDayRule.set(true);
  }

  protected async selectDate(date: Date): Promise<void> {
    await this.fetchAvailability(toStruct(date));
  }

  protected selectTime(index: number | null): void {
    const slot = index === null ? null : this.timetable()[index];
    if (!slot) return;
    this.selectedTime.set(slot);
    this.choice.emit({selectedTime: slot, slotQuantity: slot.quantity});
  }

  protected setPersons(persons: number): void {
    this.persons.set(persons);
    this.choice.emit({personAmount: persons});
  }

  private async fetchAvailability(start: DateStruct): Promise<void> {
    const request = ++this.request;
    this.loading.set(true);
    const day = Date.UTC(start.year, start.month - 1, start.day);
    const result = await this.service.getAvailability(this.asset().id, {start: day, end: day});
    if (request !== this.request) return;
    const slots: AvailabilitySlot[] = Array.isArray(result?.payload) ? result.payload : [];
    const timetable: TimeSlot[] = slots
      .filter(slot => slot.volume?.[0]?.start && slot.volume[0].end)
      .map(slot => ({start: new Date(slot.volume![0].start!), end: new Date(slot.volume![0].end!), quantity: slotQuantity(slot)}));
    const rules = this.asset().pattern?.find(pattern => pattern.type === 'slot') ?? null;
    this.timetable.set(timetable);
    this.rules.set(rules);
    let quantity = 0;
    let selected: TimeSlot | null = null;
    if (rules) {
      quantity = slots[0]?.lowestQuantity || 0;
      selected = timetable[0] ?? null;
    } else if (timetable.length) {
      quantity = timetable[0].quantity;
      selected = timetable[0];
    }
    this.selectedTime.set(selected);
    this.loading.set(false);
    this.choice.emit({selectedTime: selected, slotQuantity: quantity, assetRules: rules, startDate: start});
  }
}

/** A slot's free quantity: the lower of its quantity and its quantity in the slot */
function slotQuantity(slot: {quantity?: number; quantityInSlot?: number}): number {
  if (slot.quantity !== undefined && slot.quantityInSlot !== undefined) return Math.min(slot.quantity, slot.quantityInSlot);
  return slot.quantity ?? slot.quantityInSlot ?? 0;
}

function toStruct(date: Date): DateStruct {
  return {year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate()};
}

function startOfDay(date: Date): number {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

/** The weekday as the slot rules number it: 1 Monday … 7 Sunday */
function weekdayOf(date: Date): number {
  return date.getDay() === 0 ? 7 : date.getDay();
}
