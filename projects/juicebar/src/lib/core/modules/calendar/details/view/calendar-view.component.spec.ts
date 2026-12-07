import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CalendarService} from '../../calendar.service';
import {Booking} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {BookingDialogComponent} from './booking-dialog.component';
import {CalendarViewComponent} from './calendar-view.component';

const at = (month: number, date: number, hour = 0, minute = 0) => new Date(2026, month, date, hour, minute);

/** Friday 4 December 2026, 10:00 */
const NOW = at(11, 4, 10);

/** On 3 December a tour with a description and a customer; on 4 December a talk and a walk that overlap; a trip over three days */
const BOOKINGS: Booking[] = [
  {_id: 'b1', title: 'Tour', start: at(11, 3, 9, 5).toISOString(), end: at(11, 3, 10).toISOString(), description: 'Old town', entity_id: 'c9'},
  {_id: 'b2', title: 'Talk', start: at(11, 4, 10).toISOString(), end: at(11, 4, 11).toISOString()},
  {_id: 'b3', title: 'Walk', start: at(11, 4, 10, 30).toISOString(), end: at(11, 4, 12).toISOString()},
  {_id: 'b4', title: 'Trip', start: at(11, 7, 8).toISOString(), end: at(11, 9, 18).toISOString()},
];

describe('CalendarViewComponent', () => {
  interface Options {
    language?: string;
    get?: () => Promise<unknown>;
  }

  async function setup(options: Options = {}) {
    vi.useFakeTimers({toFake: ['Date']});
    vi.setSystemTime(NOW);
    TestBed.configureTestingModule({
      imports: [CalendarViewComponent],
      providers: [
        ...provideJuicebarTesting(),
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'c1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    vi.spyOn(juicebox, 'getLanguage').mockReturnValue(options.language ?? 'en_GB');
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const calendars = TestBed.inject(CalendarService);
    const get = vi.spyOn(calendars, 'get')
      .mockImplementation((options.get ?? (() => Promise.resolve({success: true, payload: {_id: 'c1', name: 'Guides'}}))) as never);
    const fetchBookings = vi.spyOn(calendars, 'fetchBookings')
      .mockResolvedValue({success: true, payload: {items: structuredClone(BOOKINGS), count: BOOKINGS.length}});
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({} as never);
    const fixture = TestBed.createComponent(CalendarViewComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => String(TestBed.runInInjectionContext(() => new CalendarTranslationPipe()).transform(key));
    const text = (selector: string) => element.querySelector(selector)?.textContent?.trim();
    const texts = (selector: string) => Array.from(element.querySelectorAll(selector)).map(node => node.textContent!.trim());
    const click = async (target: Element | null) => {
      (target as HTMLElement).click();
      await settle(fixture);
    };
    const navButton = (index: number) => element.querySelectorAll('.calendar-nav button')[index];
    const viewButton = (key: string) => Array.from(element.querySelectorAll('.app-segmented-option'))
      .find(button => button.textContent!.trim() === label(key))!;
    /** A day of the month shown, by its number */
    const monthDay = (number: string) => Array.from(element.querySelectorAll<HTMLElement>('.cal-day-cell:not(.cal-out-month)'))
      .find(cell => cell.querySelector('.cal-day-number')!.textContent!.trim() === number)!;
    const lastRead = () => fetchBookings.mock.calls[fetchBookings.mock.calls.length - 1];
    return {
      fixture, element, get, fetchBookings, crumb, open, label, text, texts, click, navButton, viewButton, monthDay, lastRead,
      previous: () => click(navButton(0)),
      today: () => click(navButton(1)),
      next: () => click(navButton(2)),
    };
  }

  afterEach(() => vi.useRealTimers());

  it('reads the calendar of the address, sets the breadcrumb "Calendar" / "Guides", then reads the bookings of 1 November to 31 January on the month view', async () => {
    const {get, crumb, fetchBookings, text, label, element} = await setup();
    expect(get).toHaveBeenCalledWith('c1');
    expect(crumb).toHaveBeenCalledWith({location: label('calendar'), subject: 'Guides', link: '/main/calendar'});
    expect(fetchBookings).toHaveBeenCalledTimes(1);
    expect(fetchBookings).toHaveBeenCalledWith('c1', 0, 10000, {from: at(10, 1), to: new Date(2027, 0, 31)});
    expect(crumb.mock.invocationCallOrder[0]).toBeLessThan(fetchBookings.mock.invocationCallOrder[0]);
    expect(text('.calendar-title')).toBe('December 2026');
    expect(text('.app-segmented-option--checked')).toBe(label('month'));
    expect(Array.from(element.querySelectorAll('.calendar-nav button')).map(button => button.textContent!.trim()))
      .toEqual([label('previous'), label('today'), label('next')]);
  });

  it.each([
    ['answers no success', () => Promise.resolve({success: false, error: 'Not found'})],
    ['fails', () => Promise.reject(new Error('offline'))],
  ])('where the read of the calendar %s, no bookings are read, none show and no header is set', async (_, get) => {
    const {fetchBookings, crumb, element, text} = await setup({get});
    expect(fetchBookings).not.toHaveBeenCalled();
    expect(crumb).not.toHaveBeenCalled();
    expect(element.querySelectorAll('.cal-event').length).toBe(0);
    expect(text('.calendar-title')).toBe('December 2026');
  });

  it('shows the grid from Sunday 29 November to Saturday 2 January under "Sunday" to "Saturday", the other months\' days dimmed with their bookings', async () => {
    const {texts, element} = await setup();
    expect(texts('.cal-header-cell')).toEqual(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
    const numbers = texts('.cal-day-cell .cal-day-number');
    expect([numbers[0], numbers[numbers.length - 1], numbers.length]).toEqual(['29', '2', 35]);
    expect(texts('.cal-out-month .cal-day-number')).toEqual(['29', '30', '1', '2']);
    expect(texts('.cal-today .cal-day-number')).toEqual(['4']);
    expect(element.querySelectorAll('.cal-weekend').length).toBe(10);
  });

  it('a day with two bookings shows "2" and two dots; hovering a dot shades the days holding it; a click on a dot opens "Booking", on the day nothing', async () => {
    const {fixture, monthDay, element, open, click} = await setup();
    expect(monthDay('4').querySelector('.cal-day-badge')!.textContent!.trim()).toBe('2');
    expect(monthDay('4').querySelectorAll('.cal-event').length).toBe(2);
    expect(['7', '8', '9'].map(day => monthDay(day).querySelectorAll('.cal-event').length)).toEqual([1, 1, 1]);

    const trip = monthDay('8').querySelector('.cal-event')!;
    trip.dispatchEvent(new MouseEvent('mouseenter'));
    await settle(fixture);
    const shaded = () => Array.from(element.querySelectorAll('.cal-event-highlight .cal-day-number')).map(node => node.textContent!.trim());
    expect(shaded()).toEqual(['7', '8', '9']);
    trip.dispatchEvent(new MouseEvent('mouseleave'));
    await settle(fixture);
    expect(shaded()).toEqual([]);

    await click(monthDay('4'));
    expect(open).not.toHaveBeenCalled();

    await click(monthDay('3').querySelector('.cal-event'));
    expect(open).toHaveBeenCalledWith(BookingDialogComponent, {
      data: {title: 'Tour', start: at(11, 3, 9, 5), end: at(11, 3, 10), description: 'Old town', entity_id: 'c9'},
    });
  });

  it('"Week" shows "Nov 29 - Dec 5, 2026" and reads November and December; "Day" then shows "Friday, December 4, 2026" and reads December', async () => {
    const {click, viewButton, text, label, lastRead, fetchBookings} = await setup();
    await click(viewButton('week'));
    expect(text('.app-segmented-option--checked')).toBe(label('week'));
    expect(text('.calendar-title')).toBe('Nov 29 - Dec 5, 2026');
    expect(lastRead()).toEqual(['c1', 0, 10000, {from: at(10, 1), to: at(11, 31)}]);
    await click(viewButton('day'));
    expect(text('.calendar-title')).toBe('Friday, December 4, 2026');
    expect(lastRead()).toEqual(['c1', 0, 10000, {from: at(11, 1), to: at(11, 31)}]);
    expect(fetchBookings).toHaveBeenCalledTimes(3);
  });

  it('in the month view "Next" shows January 2027 from 27 December to 6 February and reads December to February; "Today" goes back', async () => {
    const {next, today, text, texts, lastRead} = await setup();
    await next();
    expect(text('.calendar-title')).toBe('January 2027');
    const numbers = texts('.cal-day-cell .cal-day-number');
    expect([numbers[0], numbers[numbers.length - 1]]).toEqual(['27', '6']);
    expect(lastRead()).toEqual(['c1', 0, 10000, {from: at(11, 1), to: new Date(2027, 1, 28)}]);
    await today();
    expect(text('.calendar-title')).toBe('December 2026');
    expect(lastRead()).toEqual(['c1', 0, 10000, {from: at(10, 1), to: new Date(2027, 0, 31)}]);
  });

  it('"Previous" moves back a month, keeping the day; November 2026\'s grid starts on Sunday 1 November', async () => {
    const {previous, text, lastRead} = await setup();
    await previous();
    expect(text('.calendar-title')).toBe('November 2026');
    expect(lastRead()).toEqual(['c1', 0, 10000, {from: at(10, 1), to: at(11, 31)}]);
    await previous();
    expect(text('.calendar-title')).toBe('October 2026');
    expect(lastRead()).toEqual(['c1', 0, 10000, {from: at(8, 1), to: at(9, 31)}]);
  });

  it('in the day view "Next" twice reads December twice', async () => {
    const {click, viewButton, next, fetchBookings, text} = await setup();
    await click(viewButton('day'));
    fetchBookings.mockClear();
    await next();
    await next();
    expect(text('.calendar-title')).toBe('Sunday, December 6, 2026');
    expect(fetchBookings.mock.calls).toEqual([
      ['c1', 0, 10000, {from: at(11, 1), to: at(11, 31)}],
      ['c1', 0, 10000, {from: at(11, 1), to: at(11, 31)}],
    ]);
  });

  it('where a read of the bookings fails, the bookings shown stay and so does the header', async () => {
    const {today, fetchBookings, monthDay, crumb} = await setup();
    fetchBookings.mockResolvedValueOnce({success: false, error: 'boom'});
    await today();
    fetchBookings.mockRejectedValueOnce(new Error('offline'));
    await today();
    expect(fetchBookings).toHaveBeenCalledTimes(3);
    expect(monthDay('4').querySelectorAll('.cal-event').length).toBe(2);
    expect(crumb).toHaveBeenCalledTimes(1);
  });

  it('of reads that overlap, only the latest answer is shown', async () => {
    const {fixture, next, previous, fetchBookings, monthDay} = await setup();
    const answers: Array<(value: unknown) => void> = [];
    fetchBookings.mockImplementation(() => new Promise(resolve => answers.push(resolve)) as never);
    await next();
    await previous();
    answers[1]({success: true, payload: {items: [BOOKINGS[1]], count: 1}});
    await settle(fixture);
    answers[0]({success: true, payload: {items: [], count: 0}});
    await settle(fixture);
    expect(monthDay('4').querySelectorAll('.cal-event').length).toBe(1);
  });

  it('in the week view overlapping bookings sit side by side, half the width each; Enter on a block opens it; the time line is in today\'s column', async () => {
    const {click, viewButton, element, open, texts} = await setup();
    await click(viewButton('week'));
    expect(texts('.cal-header b')).toEqual(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
    expect(texts('.cal-header span')[0]).toBe('Nov 29');
    expect(texts('.cal-time-label-column .cal-time')[0]).toBe('12 AM');
    const friday = element.querySelectorAll('.cal-day-column')[5];
    const blocks = Array.from(friday.querySelectorAll<HTMLElement>('.cal-event-container'));
    expect(blocks.map(block => [block.textContent!.trim(), block.style.left, block.style.width, block.style.top, block.style.height]))
      .toEqual([['Talk', '0%', '50%', '600px', '60px'], ['Walk', '50%', '50%', '630px', '90px']]);
    expect(friday.querySelector<HTMLElement>('.cal-current-time-marker')!.style.top).toBe('600px');
    expect(element.querySelectorAll('.cal-current-time-marker').length).toBe(1);

    await click(friday.querySelector('.cal-hour-segment'));
    expect(open).not.toHaveBeenCalled();
    blocks[1].querySelector('.cal-event')!.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    expect(open).toHaveBeenCalledWith(BookingDialogComponent, {
      data: {title: 'Walk', start: at(11, 4, 10, 30), end: at(11, 4, 12), description: null, entity_id: null},
    });
  });

  it('the day view has no heading and the hours inside the day\'s column', async () => {
    const {click, viewButton, element, texts} = await setup();
    await click(viewButton('day'));
    expect(element.querySelector('.cal-day-headers')).toBeNull();
    expect(element.querySelector('.cal-time-label-column')).toBeNull();
    expect(element.querySelectorAll('.cal-day-column').length).toBe(1);
    expect(texts('.cal-day-column .cal-time')[23]).toBe('11 PM');
    expect(texts('.cal-day-column .cal-event')).toEqual(['Talk', 'Walk']);
  });

  it('for an admin in de_DE the title and the names are German', async () => {
    const {text, texts, click, viewButton} = await setup({language: 'de_DE'});
    expect(text('.calendar-title')).toBe('Dezember 2026');
    expect(texts('.cal-header-cell')).toEqual(['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']);
    await click(viewButton('week'));
    expect(text('.calendar-title')).toBe('Nov. 29 - Dez. 5, 2026');
    await click(viewButton('day'));
    expect(text('.calendar-title')).toBe('Freitag, Dezember 4, 2026');
  });
});
