import {DateStruct} from '../../../../../ui-components';
import {CalendarUpdate} from '../../calendar.types';
import {CalendarEnabledPeriod} from '../../calendar.types';

/** The early validation a calendar without one shows, and Save sends unless the field is changed */
export const DEFAULT_VALID_BEFORE = 15;

/** The Options tab's fields as the form holds them */
export interface CalendarOptionsValue {
  name: string;
  slotSize: number | string | null;
  slotVolume: number | string | null;
  validBefore: number | string | null;
  startdate: DateStruct | null;
  enddate: DateStruct | null;
}

/** The day a date is in UTC, as it is written; null for none */
export function utcDay(value: unknown): DateStruct | null {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value as string | number | Date);
  if (isNaN(date.getTime())) return null;
  return {year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate()};
}

/** Midnight UTC of a day marked on a month calendar */
export function midnightUtc(day: DateStruct): Date {
  return new Date(Date.UTC(day.year, day.month - 1, day.day));
}

/** A number field's value as a number; null where it is empty */
function numberOrNull(value: number | string | null | undefined): number | null {
  return value === null || value === undefined || value === '' ? null : Number(value);
}

/**
 * What Save sends: the calendar's id, the name and the numbers, and `enabled` with only the days marked, each as
 * midnight UTC; without a day marked, no `enabled`. No `startdate` or `enddate`.
 */
export function optionsUpdate(calendarId: string, value: CalendarOptionsValue): CalendarUpdate {
  const update: CalendarUpdate = {
    _id: calendarId,
    name: value.name,
    slotSize: numberOrNull(value.slotSize),
    slotVolume: numberOrNull(value.slotVolume),
    validBefore: numberOrNull(value.validBefore),
  };
  const enabled: CalendarEnabledPeriod = {};
  if (value.startdate) enabled.from = midnightUtc(value.startdate);
  if (value.enddate) enabled.to = midnightUtc(value.enddate);
  if (enabled.from || enabled.to) update['enabled'] = enabled;
  return update;
}
