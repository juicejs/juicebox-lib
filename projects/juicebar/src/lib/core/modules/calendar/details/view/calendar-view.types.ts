/** The View tab's calendars: a month grid, a week of hour columns, or one day of them */
export type CalendarViewMode = 'month' | 'week' | 'day';

export type {BookingDialogData, BookingPeriod} from '../../calendar.types';
import type {BookingDialogData} from '../../calendar.types';

/** A booking as the View tab shows it: what the booking dialog is given */
export type CalendarBooking = BookingDialogData;
