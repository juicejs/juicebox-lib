import {
  addMonths,
  bookingMoment,
  bookingPeriod,
  calendarLocale,
  currentTimeTop,
  dayColumns,
  hourLabels,
  monthWeeks,
  moveViewDate,
  shownPeriod,
  toCalendarBooking,
  viewTitle,
  weekdayNames,
} from './calendar-layout';
import {CalendarBooking} from './calendar-view.types';

/** A booking on local dates: (year, month 0-11, day, hour, minute) */
function booking(title: string, start: number[], end: number[]): CalendarBooking {
  const at = ([year, month, day, hour = 0, minute = 0]: number[]) => new Date(year, month, day, hour, minute);
  return {title, start: at(start), end: at(end), description: null, entity_id: null};
}

const DECEMBER_4 = new Date(2026, 11, 4, 9, 30);
const day = (year: number, month: number, date: number) => new Date(year, month, date);

describe('calendar layout', () => {
  const de = calendarLocale('de_DE', 'en-US');

  describe('locale', () => {
    it('is German for an admin in de_DE, the app\'s own locale for any other language', () => {
      expect(de).toBe('de');
      expect(calendarLocale('en_GB', 'en-US')).toBe('en-US');
      expect(calendarLocale('hr_HR', 'en-US')).toBe('en-US');
    });
  });

  describe('month grid', () => {
    it('December 2026 runs in whole weeks from Sunday 29 November to Saturday 2 January', () => {
      const weeks = monthWeeks(DECEMBER_4, [], DECEMBER_4, 'en-US');
      expect(weeks.length).toBe(5);
      expect(weeks.every(week => week.days.length === 7)).toBe(true);
      expect(weeks[0].days[0].date).toEqual(day(2026, 10, 29));
      expect(weeks[4].days[6].date).toEqual(day(2027, 0, 2));
      const days = weeks.flatMap(week => week.days);
      expect(days.filter(entry => !entry.inMonth).map(entry => entry.number)).toEqual(['29', '30', '1', '2']);
      expect(days.filter(entry => entry.isToday).map(entry => entry.number)).toEqual(['4']);
      expect(weeks[0].days.map(entry => entry.isWeekend)).toEqual([true, false, false, false, false, false, true]);
    });

    it('January 2027 runs from 27 December to 6 February', () => {
      const weeks = monthWeeks(day(2027, 0, 4), [], DECEMBER_4, 'en-US');
      expect(weeks[0].days[0].date).toEqual(day(2026, 11, 27));
      expect(weeks[weeks.length - 1].days[6].date).toEqual(day(2027, 1, 6));
    });

    it('a booking counts on every day it spans, the other months\' days included, in the order answered', () => {
      const long = booking('long', [2026, 10, 30, 20], [2026, 11, 2, 9]);
      const short = booking('short', [2026, 11, 1, 10], [2026, 11, 1, 11]);
      const elsewhere = booking('elsewhere', [2027, 1, 10, 10], [2027, 1, 10, 11]);
      const days = monthWeeks(DECEMBER_4, [long, short, elsewhere], DECEMBER_4, 'en-US').flatMap(week => week.days);
      const titles = (date: number, month = 11) => days.find(entry => entry.date.getTime() === day(2026, month, date).getTime())!
        .bookings.map(entry => entry.title);
      expect(titles(29, 10)).toEqual([]);
      expect(titles(30, 10)).toEqual(['long']);
      expect(titles(1)).toEqual(['long', 'short']);
      expect(titles(2)).toEqual(['long']);
      expect(titles(3)).toEqual([]);
    });

    it('names the weekdays in full from Sunday, in German for de', () => {
      expect(weekdayNames(DECEMBER_4, 'en-US')).toEqual(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
      expect(weekdayNames(DECEMBER_4, de)).toEqual(['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']);
    });
  });

  describe('the months read', () => {
    it('the month grid of December 2026 reads 1 November to 31 January, both at 00:00', () => {
      expect(bookingPeriod('month', DECEMBER_4)).toEqual({from: day(2026, 10, 1), to: day(2027, 0, 31)});
    });

    it('a week across two months reads both; the day view reads its month', () => {
      expect(bookingPeriod('week', DECEMBER_4)).toEqual({from: day(2026, 10, 1), to: day(2026, 11, 31)});
      expect(bookingPeriod('day', DECEMBER_4)).toEqual({from: day(2026, 11, 1), to: day(2026, 11, 31)});
      expect(bookingPeriod('week', day(2026, 11, 10))).toEqual({from: day(2026, 11, 1), to: day(2026, 11, 31)});
    });

    it('January 2027 reads 1 December to 28 February', () => {
      expect(bookingPeriod('month', day(2027, 0, 4))).toEqual({from: day(2026, 11, 1), to: day(2027, 1, 28)});
    });

    it('in Europe/Berlin these are the moments the old admin sent', () => {
      if (Intl.DateTimeFormat().resolvedOptions().timeZone !== 'Europe/Berlin') return;
      const period = bookingPeriod('month', DECEMBER_4);
      expect([period.from.toISOString(), period.to.toISOString()]).toEqual(['2026-10-31T23:00:00.000Z', '2027-01-30T23:00:00.000Z']);
    });
  });

  describe('periods and moving', () => {
    it('the week runs Sunday to Saturday; the day is the view date', () => {
      expect(shownPeriod('week', DECEMBER_4).start).toEqual(day(2026, 10, 29));
      expect(shownPeriod('week', DECEMBER_4).end).toEqual(new Date(2026, 11, 5, 23, 59, 59, 999));
      expect(shownPeriod('day', DECEMBER_4).start).toEqual(day(2026, 11, 4));
    });

    it('moves by a month keeping the day (the 31st to a shorter month\'s last day), a week, or a day', () => {
      expect(moveViewDate('month', DECEMBER_4, 1)).toEqual(new Date(2027, 0, 4, 9, 30));
      expect(moveViewDate('month', new Date(2027, 0, 31), 1)).toEqual(day(2027, 1, 28));
      expect(moveViewDate('month', new Date(2026, 2, 31), -1)).toEqual(day(2026, 1, 28));
      expect(addMonths(DECEMBER_4, 0)).toEqual(DECEMBER_4);
      expect(moveViewDate('week', DECEMBER_4, -1)).toEqual(new Date(2026, 10, 27, 9, 30));
      expect(moveViewDate('day', DECEMBER_4, 1)).toEqual(new Date(2026, 11, 5, 9, 30));
    });
  });

  describe('titles', () => {
    it('in en-US', () => {
      expect(viewTitle('month', DECEMBER_4, 'en-US')).toBe('December 2026');
      expect(viewTitle('week', DECEMBER_4, 'en-US')).toBe('Nov 29 - Dec 5, 2026');
      expect(viewTitle('week', day(2026, 11, 29), 'en-US')).toBe('Dec 27, 2026 - Jan 2, 2027');
      expect(viewTitle('day', DECEMBER_4, 'en-US')).toBe('Friday, December 4, 2026');
    });

    it('in German for de', () => {
      expect(viewTitle('month', DECEMBER_4, de)).toBe('Dezember 2026');
      expect(viewTitle('week', DECEMBER_4, de)).toBe('Nov. 29 - Dez. 5, 2026');
      expect(viewTitle('day', DECEMBER_4, de)).toBe('Freitag, Dezember 4, 2026');
    });

    it('the hours run "12 AM" to "11 PM" in every language', () => {
      for (const locale of ['en-US', de]) {
        const hours = hourLabels(locale);
        expect(hours.length).toBe(24);
        expect([hours[0], hours[1], hours[11], hours[12], hours[13], hours[23]]).toEqual(['12 AM', '1 AM', '11 AM', '12 PM', '1 PM', '11 PM']);
      }
    });
  });

  describe('week and day columns', () => {
    const columnsOf = (bookings: CalendarBooking[], view: 'week' | 'day' = 'week', viewDate = DECEMBER_4) =>
      dayColumns(view, viewDate, bookings, DECEMBER_4, 'en-US');

    it('the week has the days Sunday to Saturday headed "Sunday" and "Nov 29"; today and the weekend marked', () => {
      const columns = columnsOf([]);
      expect(columns.map(column => column.weekday)).toEqual(weekdayNames(DECEMBER_4, 'en-US'));
      expect(columns[0].monthDay).toBe('Nov 29');
      expect(columns.map(column => column.isToday)).toEqual([false, false, false, false, false, true, false]);
      expect(columns.map(column => column.isWeekend)).toEqual([true, false, false, false, false, false, true]);
      expect(columnsOf([], 'day').map(column => column.date)).toEqual([day(2026, 11, 4)]);
    });

    it('a booking is a block from its start to its end, a minute a pixel', () => {
      const [block] = columnsOf([booking('a', [2026, 11, 4, 9, 5], [2026, 11, 4, 10, 0])])[5].bookings;
      expect([block.top, block.height, block.left, block.width, block.title]).toEqual([545, 55, 0, 100, 'a']);
      expect([block.startsBeforeDay, block.endsAfterDay]).toEqual([false, false]);
    });

    it('bookings from 10:00 to 11:00 and from 10:30 to 12:00 sit side by side, half the width each, the earlier on the left', () => {
      const late = booking('late', [2026, 11, 4, 10, 30], [2026, 11, 4, 12]);
      const early = booking('early', [2026, 11, 4, 10], [2026, 11, 4, 11]);
      const blocks = columnsOf([late, early])[5].bookings;
      expect(blocks.map(block => [block.title, block.left, block.width])).toEqual([['early', 0, 50], ['late', 50, 50]]);
    });

    it('a third booking overlapping both takes a third column; one after them takes the whole width again', () => {
      const blocks = columnsOf([
        booking('a', [2026, 11, 4, 10], [2026, 11, 4, 12]),
        booking('b', [2026, 11, 4, 10, 30], [2026, 11, 4, 11, 30]),
        booking('c', [2026, 11, 4, 11], [2026, 11, 4, 13]),
        booking('d', [2026, 11, 4, 14], [2026, 11, 4, 15]),
      ])[5].bookings;
      expect(blocks.map(block => [block.title, Math.round(block.left), Math.round(block.width)]))
        .toEqual([['a', 0, 33], ['b', 33, 33], ['c', 67, 33], ['d', 0, 100]]);
    });

    it('a booking that runs past midnight goes on in the next day\'s column', () => {
      const columns = columnsOf([booking('night', [2026, 11, 4, 22], [2026, 11, 5, 2])]);
      const [evening] = columns[5].bookings;
      const [morning] = columns[6].bookings;
      expect([evening.top, evening.height, evening.startsBeforeDay, evening.endsAfterDay]).toEqual([1320, 119, false, true]);
      expect([morning.top, morning.height, morning.startsBeforeDay, morning.endsAfterDay]).toEqual([0, 120, true, false]);
    });

    it('the current time\'s line is in today\'s column only, at its minutes since midnight', () => {
      expect(currentTimeTop(day(2026, 11, 4), new Date(2026, 11, 4, 9, 30, 40))).toBe(570);
      expect(currentTimeTop(day(2026, 11, 5), new Date(2026, 11, 4, 9, 30))).toBeNull();
    });

    it('on the days the clock changes, the line runs at the time the clock shows, as the bookings do', () => {
      // 29 March and 25 October 2026 change the clock in Europe; elsewhere they are ordinary days
      for (const [month, date] of [[2, 29], [9, 25]]) {
        expect(currentTimeTop(day(2026, month, date), new Date(2026, month, date, 10, 0))).toBe(600);
      }
    });
  });

  describe('bookings', () => {
    it('keep their title, start, end, description and customer id; none is left empty', () => {
      expect(toCalendarBooking({_id: 'x', title: 'Tour', start: '2026-12-04T08:05:00.000Z', end: '2026-12-04T09:00:00.000Z', description: '', entity_id: 'c1', customer: []}))
        .toEqual({title: 'Tour', start: new Date('2026-12-04T08:05:00.000Z'), end: new Date('2026-12-04T09:00:00.000Z'), description: null, entity_id: 'c1'});
    });

    it('a moment in the dialog is the day and month without leading zeros, the year, hours and minutes in two digits', () => {
      expect(bookingMoment(new Date(2026, 11, 4, 9, 5))).toBe('4.12.2026 09:05');
      expect(bookingMoment(new Date(2027, 0, 15, 14, 30))).toBe('15.1.2027 14:30');
    });
  });
});
