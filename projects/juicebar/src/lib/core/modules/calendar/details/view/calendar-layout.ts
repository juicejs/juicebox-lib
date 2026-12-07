import {formatDate, registerLocaleData} from '@angular/common';
import localeDe from '@angular/common/locales/de';
import type {Booking} from '../../calendar.types';
import type {BookingPeriod, CalendarBooking, CalendarViewMode} from './calendar-view.types';

/*
 * The View tab's dates and layout, as the old admin's angular-calendar 0.28 and its calendar-utils worked them out
 * (`getMonthView`, `getWeekView`, `getDayView`, `CalendarAngularDateFormatter`): weeks start on Sunday, Saturday and
 * Sunday are the weekend, the whole day from 00:00 to 23:59 in two half-hour rows per hour, all in the browser's time
 * zone. Nothing here reads the clock: today and now are given.
 */

/** Two half-hour rows per hour, each 30px high: an hour is 60px, a minute 1px */
export const HOUR_SEGMENTS = 2;
export const SEGMENT_HEIGHT = 30;
const MINUTES_IN_HOUR = 60;
const PIXELS_PER_MINUTE = (HOUR_SEGMENTS * SEGMENT_HEIGHT) / MINUTES_IN_HOUR;
const MS_IN_MINUTE = 60_000;
/** Sunday and Saturday */
const WEEKEND_DAYS: readonly number[] = [0, 6];

/** One day of the month grid */
export interface MonthDay {
  key: number;
  date: Date;
  /** The day's number, as the locale writes it */
  number: string;
  /** Of the month shown; the days of the months before and after are dimmed */
  inMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  /** The bookings the day holds, in the order answered; one spanning several days is on each of them */
  bookings: CalendarBooking[];
}

/** A row of the month grid, Sunday to Saturday */
export interface MonthWeek {
  key: number;
  days: MonthDay[];
}

/** A booking in a day's column: px from the top of the day, % of the column's width */
export interface TimedBooking {
  booking: CalendarBooking;
  title: string;
  /** What a screen reader says for the block: its day, title and times */
  label: string;
  top: number;
  height: number;
  left: number;
  width: number;
  /** It began on a day before, and goes on from the column's top */
  startsBeforeDay: boolean;
  /** It runs past midnight, and goes on in the next day's column */
  endsAfterDay: boolean;
}

/** A day of the week or day view, with its heading and its bookings */
export interface DayColumn {
  key: number;
  date: Date;
  /** The weekday in full, such as "Sunday" */
  weekday: string;
  /** The short month and the day, such as "Nov 29" */
  monthDay: string;
  isToday: boolean;
  isWeekend: boolean;
  bookings: TimedBooking[];
}

// ---------------------------------------------------------------------------------------------------------------
// Dates, in the browser's time zone (date-fns 2, as the old admin's date adapter)
// ---------------------------------------------------------------------------------------------------------------

export function startOfDay(date: Date): Date {
  const result = new Date(date.getTime());
  result.setHours(0, 0, 0, 0);
  return result;
}

export function endOfDay(date: Date): Date {
  const result = new Date(date.getTime());
  result.setHours(23, 59, 59, 999);
  return result;
}

/** The same time so many days on, across a change of daylight saving time too */
export function addDays(date: Date, amount: number): Date {
  const result = new Date(date.getTime());
  if (amount) result.setDate(result.getDate() + amount);
  return result;
}

/** So many months on, keeping the day of the month: the 31st goes to a shorter month's last day */
export function addMonths(date: Date, amount: number): Date {
  const result = new Date(date.getTime());
  if (!amount) return result;
  const dayOfMonth = result.getDate();
  const endOfDesiredMonth = new Date(result.getTime());
  endOfDesiredMonth.setMonth(result.getMonth() + amount + 1, 0);
  if (dayOfMonth >= endOfDesiredMonth.getDate()) return endOfDesiredMonth;
  result.setFullYear(endOfDesiredMonth.getFullYear(), endOfDesiredMonth.getMonth(), dayOfMonth);
  return result;
}

function startOfMonth(date: Date): Date {
  const result = startOfDay(date);
  result.setDate(1);
  return result;
}

function endOfMonth(date: Date): Date {
  const result = new Date(date.getTime());
  result.setFullYear(result.getFullYear(), result.getMonth() + 1, 0);
  result.setHours(23, 59, 59, 999);
  return result;
}

/** The Sunday of the week, at 00:00 */
function startOfWeek(date: Date): Date {
  const result = startOfDay(date);
  result.setDate(result.getDate() - result.getDay());
  return result;
}

/** The Saturday of the week, at 23:59:59.999 */
function endOfWeek(date: Date): Date {
  const result = endOfDay(date);
  result.setDate(result.getDate() + 6 - result.getDay());
  return result;
}

function isSameDay(left: Date, right: Date): boolean {
  return startOfDay(left).getTime() === startOfDay(right).getTime();
}

function isSameSecond(left: Date, right: Date): boolean {
  return Math.floor(left.getTime() / 1000) === Math.floor(right.getTime() / 1000);
}

/** Whole minutes between, cut towards zero */
function differenceInMinutes(left: Date, right: Date): number {
  return Math.trunc((left.getTime() - right.getTime()) / MS_IN_MINUTE);
}

function isValidDate(date: unknown): date is Date {
  return date instanceof Date && !isNaN(date.getTime());
}

/** The booking's end, where it has one that is a date */
function endOf(booking: CalendarBooking): Date | null {
  return isValidDate(booking.end) ? booking.end : null;
}

/** Whether the booking falls in the period: it starts or ends in it, spans it, or starts or ends at its edges */
function isInPeriod(booking: CalendarBooking, periodStart: Date, periodEnd: Date): boolean {
  const start = booking.start;
  if (!isValidDate(start)) return false;
  const end = endOf(booking) ?? start;
  return (start > periodStart && start < periodEnd)
    || (end > periodStart && end < periodEnd)
    || (start < periodStart && end > periodEnd)
    || isSameSecond(start, periodStart) || isSameSecond(start, periodEnd)
    || isSameSecond(end, periodStart) || isSameSecond(end, periodEnd);
}

// ---------------------------------------------------------------------------------------------------------------
// Periods, titles, moving the view date
// ---------------------------------------------------------------------------------------------------------------

/**
 * The locale of the calendar's names: German for an admin working in `de_DE` (registered as the old admin did), the
 * app's own locale for every other language
 */
export function calendarLocale(language: string, appLocale: string): string {
  if (language !== 'de_DE') return appLocale;
  registerLocaleData(localeDe);
  return 'de';
}

/** The first and the last day the view shows: the month grid's whole weeks, the week, or the day */
export function shownPeriod(view: CalendarViewMode, viewDate: Date): {start: Date; end: Date} {
  switch (view) {
    case 'month':
      return {start: startOfWeek(startOfMonth(viewDate)), end: endOfWeek(endOfMonth(viewDate))};
    case 'week':
      return {start: startOfWeek(viewDate), end: endOfWeek(viewDate)};
    case 'day':
      return {start: startOfDay(viewDate), end: endOfDay(viewDate)};
  }
}

/** The whole months the view shows: from the first day of the first one at 00:00 to the last day of the last at 00:00 */
export function bookingPeriod(view: CalendarViewMode, viewDate: Date): BookingPeriod {
  const {start, end} = shownPeriod(view, viewDate);
  return {from: startOfMonth(start), to: startOfDay(endOfMonth(end))};
}

/** "Previous" (-1) and "Next" (1): a month, a week or a day back or on */
export function moveViewDate(view: CalendarViewMode, viewDate: Date, step: 1 | -1): Date {
  switch (view) {
    case 'month':
      return addMonths(viewDate, step);
    case 'week':
      return addDays(viewDate, 7 * step);
    case 'day':
      return addDays(viewDate, step);
  }
}

/** "December 2026", "Nov 29 - Dec 5, 2026" (the year after the first day too where the week spans two), "Friday, December 4, 2026" */
export function viewTitle(view: CalendarViewMode, viewDate: Date, locale: string): string {
  switch (view) {
    case 'month':
      return formatDate(viewDate, 'LLLL y', locale);
    case 'week': {
      const {start, end} = shownPeriod('week', viewDate);
      const format = (date: Date, withYear: boolean) => formatDate(date, 'MMM d' + (withYear ? ', yyyy' : ''), locale);
      return `${format(start, start.getFullYear() !== end.getFullYear())} - ${format(end, true)}`;
    }
    case 'day':
      return formatDate(viewDate, 'EEEE, MMMM d, y', locale);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The month grid
// ---------------------------------------------------------------------------------------------------------------

/** The weekday names in full, Sunday to Saturday */
export function weekdayNames(viewDate: Date, locale: string): string[] {
  const sunday = startOfWeek(viewDate);
  return Array.from({length: 7}, (_, index) => formatDate(addDays(sunday, index), 'EEEE', locale));
}

/** The whole weeks from the one holding the month's first day to the one holding its last, each day with its bookings */
export function monthWeeks(viewDate: Date, bookings: readonly CalendarBooking[], today: Date, locale: string): MonthWeek[] {
  const {start, end} = shownPeriod('month', viewDate);
  const inGrid = bookings.filter(booking => isInPeriod(booking, start, end));
  const weeks: MonthWeek[] = [];
  for (let date = start; date <= end; date = startOfDay(addDays(date, 1))) {
    if (date.getDay() === 0) weeks.push({key: date.getTime(), days: []});
    weeks[weeks.length - 1].days.push({
      key: date.getTime(),
      date,
      number: formatDate(date, 'd', locale),
      inMonth: date.getMonth() === viewDate.getMonth() && date.getFullYear() === viewDate.getFullYear(),
      isToday: isSameDay(date, today),
      isWeekend: WEEKEND_DAYS.includes(date.getDay()),
      bookings: inGrid.filter(booking => isInPeriod(booking, date, endOfDay(date))),
    });
  }
  return weeks;
}

// ---------------------------------------------------------------------------------------------------------------
// The week and day views
// ---------------------------------------------------------------------------------------------------------------

/** The hours down the side, "12 AM" to "11 PM" */
export function hourLabels(locale: string): string[] {
  return Array.from({length: 24}, (_, hour) => formatDate(new Date(2000, 0, 1, hour), 'h a', locale));
}

/** The days of the week view, Sunday to Saturday, or the day of the day view, each with its bookings laid out */
export function dayColumns(
  view: 'week' | 'day',
  viewDate: Date,
  bookings: readonly CalendarBooking[],
  today: Date,
  locale: string,
): DayColumn[] {
  const {start, end} = shownPeriod(view, viewDate);
  const columns: DayColumn[] = [];
  for (let date = start; date < end; date = startOfDay(addDays(date, 1))) {
    columns.push({
      key: date.getTime(),
      date,
      weekday: formatDate(date, 'EEEE', locale),
      monthDay: formatDate(date, 'MMM d', locale),
      isToday: isSameDay(date, today),
      isWeekend: WEEKEND_DAYS.includes(date.getDay()),
      bookings: dayBookings(date, bookings, locale),
    });
  }
  return columns;
}

/**
 * Where the current time's line runs in a day's column, in px from its top: at the time the clock shows, as the
 * bookings are placed, also on a day the clock changes (fixed on the owner's ruling of 2026-12-04: the old line ran an
 * hour off on those days); none in another day's column
 */
export function currentTimeTop(columnDate: Date, now: Date): number | null {
  const dayStart = startOfDay(columnDate);
  const dayEnd = new Date(dayStart.getTime());
  dayEnd.setHours(23, 59);
  if (!isSameDay(columnDate, now) || now < dayStart || now > dayEnd) return null;
  return (differenceInMinutes(now, dayStart) + dayStart.getTimezoneOffset() - now.getTimezoneOffset()) * PIXELS_PER_MINUTE;
}

interface PlacedBooking {
  booking: CalendarBooking;
  top: number;
  height: number;
  left: number;
  width: number;
  startsBeforeDay: boolean;
  endsAfterDay: boolean;
}

/** The ones of `events` that overlap the band from `top` to `bottom` */
function overlapping<T extends {top: number; height: number}>(events: readonly T[], top: number, bottom: number): T[] {
  return events.filter(event => {
    const eventTop = event.top;
    const eventBottom = event.top + event.height;
    return (top < eventBottom && eventBottom < bottom)
      || (top < eventTop && eventTop < bottom)
      || (eventTop <= top && bottom <= eventBottom);
  });
}

/**
 * A day's bookings as blocks from their start to their end, the part of the day they cover; those that overlap share
 * the column's width side by side, the one starting first on the left (calendar-utils' `getDayView` and its columns)
 */
function dayBookings(date: Date, bookings: readonly CalendarBooking[], locale: string): TimedBooking[] {
  const startOfView = startOfDay(date);
  const endOfView = endOfDay(date);
  const placed: PlacedBooking[] = [];
  const inDay = bookings
    .filter(booking => isInPeriod(booking, startOfView, endOfView))
    .sort((left, right) => left.start.valueOf() - right.start.valueOf());
  for (const booking of inDay) {
    const start = booking.start;
    const bookingEnd = endOf(booking);
    const end = bookingEnd ?? start;
    const startsBeforeDay = start < startOfView;
    const endsAfterDay = end > endOfView;
    let top = 0;
    if (start > startOfView) {
      // The minutes as the clock shows them, also on a day the clock changes
      top += differenceInMinutes(start, startOfView) + (startOfView.getTimezoneOffset() - start.getTimezoneOffset());
    }
    top = Math.floor(top * PIXELS_PER_MINUTE);
    const from = startsBeforeDay ? startOfView : start;
    const to = endsAfterDay ? endOfView : end;
    const minutes = differenceInMinutes(to, from) + (from.getTimezoneOffset() - to.getTimezoneOffset());
    const height = Math.floor(bookingEnd ? minutes * PIXELS_PER_MINUTE : SEGMENT_HEIGHT);
    const before = overlapping(placed, top, top + height);
    let left = 0;
    while (before.some(other => other.left === left)) left += 1;
    placed.push({booking, top, height, left, width: 1, startsBeforeDay, endsAfterDay});
  }

  // How many columns the overlapping bookings take, following each chain of overlaps to its widest
  const columnCount = (group: PlacedBooking[]): number => {
    const count = Math.max(...group.map(event => event.left + 1));
    const next = placed
      .filter(event => event.left >= count)
      .filter(event => overlapping(group, event.top, event.top + event.height).length > 0);
    return next.length > 0 ? columnCount(next) : count;
  };
  const widened = placed.map(event => {
    const width = 100 / columnCount(overlapping(placed, event.top, event.top + event.height));
    return {...event, left: event.left * width, width};
  });
  return widened.map(event => {
    const onTheRight = overlapping(widened.filter(other => other.left > event.left), event.top, event.top + event.height);
    const width = onTheRight.length > 0 ? Math.min(...onTheRight.map(other => other.left)) - event.left : event.width;
    const title = event.booking.title ?? '';
    return {...event, width, title, label: blockLabel(event.booking, title, locale)};
  });
}

/** The day, the title and the times, as angular-calendar told a screen reader */
function blockLabel(booking: CalendarBooking, title: string, locale: string): string {
  const end = endOf(booking);
  const times = formatDate(booking.start, 'hh:mm a', locale) + (end ? ` - ${formatDate(end, 'hh:mm a', locale)}` : '');
  return `${formatDate(booking.start, 'EEEE MMMM dd', locale)}, ${title}, ${times}`;
}

// ---------------------------------------------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------------------------------------------

/** A booking answered, as the View tab shows it: its title, start, end, description and customer id */
export function toCalendarBooking(booking: Booking): CalendarBooking {
  return {
    title: booking.title,
    start: new Date(booking.start ?? NaN),
    end: new Date(booking.end ?? NaN),
    description: booking.description ? booking.description : null,
    entity_id: booking.entity_id ? booking.entity_id : null,
  };
}

/** A moment in the booking dialog: the day and the month without leading zeros, the year, hours and minutes in two digits */
export function bookingMoment(value: Date | string): string {
  const date = new Date(value);
  const twoDigits = (part: number) => (part < 10 ? '0' : '') + part;
  return `${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear()} ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}
