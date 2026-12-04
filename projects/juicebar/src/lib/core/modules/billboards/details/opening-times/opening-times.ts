import {TimeStruct} from '../../../../../ui-components';
import {Billboard, BillboardOpeningTime} from '../../billboards.types';

/** The weekdays, as the billboard keeps its times under them and as the page shows them */
export const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

/** The billboard's times under each weekday */
export type OpeningTimes = Record<string, BillboardOpeningTime[]>;

/**
 * The times of the billboard's `attributes.openingTimes` under each weekday, in the order read. A billboard without
 * opening times has none; a day whose entry holds no list of times (such as opening times kept as texts per language)
 * has none either.
 */
export function openingTimesOf(billboard: Billboard | null): OpeningTimes {
  const kept = billboard?.attributes?.openingTimes;
  const days: Record<string, unknown> = kept && typeof kept === 'object' ? kept : {};
  return Object.fromEntries(WEEKDAYS.map(day => {
    const times = days[day];
    return [day, Array.isArray(times) ? times.filter(time => !!time && typeof time === 'object') : []];
  }));
}

/** A time as the billboard keeps it: two-digit hours, ":" and two-digit minutes, such as `09:05` */
export function openingTimeText(time: {hour: number, minute: number}): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${two(time.hour)}:${two(time.minute)}`;
}

/** A kept time (`08:00`) for the hour and minute pickers, read as the old dialog read it */
export function pickerTime(text: string): TimeStruct {
  return {hour: parseInt(String(text).substring(0, 2), 10), minute: parseInt(String(text).substring(3, 5), 10), second: 0};
}
