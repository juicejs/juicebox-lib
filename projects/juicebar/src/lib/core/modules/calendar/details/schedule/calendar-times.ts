import {TimeStruct} from '../../../../../ui-components';

/** A time picker at 00:00, as a new time and a new exception start */
export function midnight(): TimeStruct {
  return {hour: 0, minute: 0, second: 0};
}

/** A time as the calendar keeps it: two-digit hours, ":" and two-digit minutes, such as `09:05` */
export function calendarTimeText(time: {hour: number; minute: number}): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${two(time.hour)}:${two(time.minute)}`;
}

/** A kept time (`08:00`) for the pickers: the hours in its first two characters, the minutes in the fourth and fifth */
export function pickerTime(text: string): TimeStruct {
  const kept = String(text);
  return {hour: parseInt(kept.substring(0, 2), 10), minute: parseInt(kept.substring(3, 5), 10), second: 0};
}
