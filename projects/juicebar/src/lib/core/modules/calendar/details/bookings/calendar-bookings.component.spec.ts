import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CalendarService} from '../../calendar.service';
import {Booking} from '../../calendar.types';
import {calendarDictionary} from '../../i18n/calendar_dictionary';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {bookingRow, bookingTime, customerName} from './calendar-bookings';
import {CalendarBookingsComponent} from './calendar-bookings.component';

const BOOKING: Booking = {
  _id: 'k1', title: 'Morning tour', start: new Date(2026, 11, 5, 14, 30), end: new Date(2026, 11, 5, 15, 0),
  customer: [{firstname: 'Anna', lastname: 'Berg'}],
};

describe('CalendarBookingsComponent', () => {
  // The labels this group adds, until they are merged into the dictionary

  async function setup(answer: unknown = {success: true, payload: {_id: 'c1', name: 'Guided tours'}}, bookings: Booking[] = [BOOKING], count?: number) {
    TestBed.configureTestingModule({
      imports: [CalendarBookingsComponent],
      providers: [
        ...provideJuicebarTesting(),
        CalendarTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'c1'})}}}},
      ],
    });
    signInTestUser();
    const service = TestBed.inject(CalendarService);
    const get = vi.spyOn(service, 'get').mockResolvedValue(answer as never);
    const fetchBookings = vi.spyOn(service, 'fetchBookings')
      .mockImplementation(async () => ({success: true, payload: {items: bookings, count: count ?? bookings.length}}));
    const removeBooking = vi.spyOn(service, 'removeBooking').mockResolvedValue({success: true});
    const juicebox = TestBed.inject(JuiceboxService);
    const crumb = vi.spyOn(juicebox, 'setTitleAndBreadcrumps');
    const navigation = vi.spyOn(juicebox, 'navigationEvent');
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const closed = new Subject<boolean | undefined>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockImplementation(() => ({closed}) as never);
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(CalendarBookingsComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const filter = element.querySelector<HTMLInputElement>('input.customer-filter')!;
    const type = (text: string) => {
      filter.value = text;
      filter.dispatchEvent(new KeyboardEvent('keyup'));
    };
    return {
      fixture, element, component: fixture.componentInstance as any, get, fetchBookings, removeBooking, crumb, navigation,
      toast, open, closed, alert, type,
    };
  }

  afterEach(() => vi.restoreAllMocks());

  it('reads the calendar, sets only the breadcrumb "Calendar" / its name, then reads page 0 with 10 and `{}`', async () => {
    const {get, fetchBookings, crumb, navigation} = await setup();
    expect(get).toHaveBeenCalledWith('c1');
    expect(crumb).not.toHaveBeenCalled();
    expect(navigation).toHaveBeenCalledTimes(1);
    expect(navigation).toHaveBeenCalledWith({location: 'Calendar', subject: 'Guided tours', link: '/main/calendar'});
    expect(fetchBookings).toHaveBeenCalledTimes(1);
    expect(fetchBookings).toHaveBeenLastCalledWith('c1', 0, 10, {});
  });

  it('a calendar that cannot be read sets no header and reads no bookings', async () => {
    const {crumb, fetchBookings} = await setup(false);
    expect(crumb).not.toHaveBeenCalled();
    expect(fetchBookings).not.toHaveBeenCalled();
  });

  it('has the columns Name, Start, End, the customer filter and Action, none sorting, and no page sizes', async () => {
    const {component, element} = await setup();
    expect(component.columns.map((column: any) => [column.label, !!column.sortable, column.width]))
      .toEqual([['Name', false, undefined], ['Start', false, undefined], ['End', false, undefined],
        ['Customer', false, undefined], ['Action', false, undefined]]);
    expect(element.querySelector<HTMLInputElement>('input.customer-filter')!.placeholder).toBe('Customer');
    expect(element.querySelector('.paginator-size')).toBeNull();
  });

  it('shows the start as "05.12.26 14:30" and the customer\'s names as far as there are any', async () => {
    const {element} = await setup();
    expect(element.textContent).toContain('05.12.26 14:30');
    expect(element.textContent).toContain('Anna Berg');
    expect(bookingTime(undefined)).toBe('');
    expect(customerName({_id: 'x'})).toBe('');
    expect(customerName({_id: 'x', customer: []})).toBe('');
    expect(customerName({_id: 'x', customer: [{firstname: 'Anna'}]})).toBe('Anna');
    expect(customerName({_id: 'x', customer: [{lastname: 'Berg'}]})).toBe('Berg');
    expect(bookingRow({_id: 'x'})).toEqual({_id: 'x', title: '', start: '', end: '', customer: ''});
  });

  it('each key released in the customer filter reads page 0 with the term; paging keeps it; emptying sends `filter: []`', async () => {
    const {fixture, component, fetchBookings, type} = await setup(undefined, [BOOKING], 40);
    component.onPage({pageIndex: 2, pageSize: 10, length: 40});
    fetchBookings.mockClear();
    type('B');
    type('Be');
    type('Ber');
    expect(fetchBookings).toHaveBeenCalledTimes(3);
    const term = {property: 'customer', term: 'Ber', fullText: true, language: false, languages: null};
    expect(fetchBookings).toHaveBeenLastCalledWith('c1', 0, 10, {filter: [term]});
    expect(component.page()).toBe(1);
    await settle(fixture);
    component.onPage({pageIndex: 1, pageSize: 10, length: 40});
    expect(fetchBookings).toHaveBeenLastCalledWith('c1', 1, 10, {filter: [term]});
    type('');
    expect(fetchBookings).toHaveBeenLastCalledWith('c1', 0, 10, {filter: []});
    fetchBookings.mockClear();
    type('');
    expect(fetchBookings).not.toHaveBeenCalled();
  });

  it('a key released while the field and the filter are both empty reads nothing', async () => {
    const {fetchBookings, type} = await setup();
    fetchBookings.mockClear();
    type('');
    expect(fetchBookings).not.toHaveBeenCalled();
  });

  it('a click on a booking shows the alert "Sorry not implemented"; a click on its bin does not', async () => {
    const {element, alert, open} = await setup();
    element.querySelector<HTMLElement>('td.cdk-cell, .dt-card')!.click();
    expect(alert).toHaveBeenCalledWith('Sorry not implemented');
    alert.mockClear();
    element.querySelector<HTMLButtonElement>('.dt-row-actions button')!.click();
    expect(open).toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it('the bin asks "… delete this booking?"; Cancel sends nothing; Ok removes it and reads the page shown with the filter', async () => {
    const {fixture, component, open, closed, removeBooking, fetchBookings, toast, type} = await setup(undefined, [BOOKING], 40);
    type('Ber');
    await settle(fixture);
    component.onPage({pageIndex: 2, pageSize: 10, length: 40});
    await settle(fixture);
    component.delete(component.rows()[0]);
    expect(open.mock.lastCall![1]).toEqual({
      data: {completeMessage: 'Are you sure you want to delete this booking', destructive: true},
    });
    closed.next(false);
    closed.next(undefined);
    expect(removeBooking).not.toHaveBeenCalled();
    fetchBookings.mockClear();
    removeBooking.mockResolvedValue(false as never);
    closed.next(true);
    await settle(fixture);
    expect(removeBooking).toHaveBeenCalledWith('c1', 'k1');
    expect(fetchBookings).toHaveBeenLastCalledWith('c1', 2, 10,
      {filter: [{property: 'customer', term: 'Ber', fullText: true, language: false, languages: null}]});
    expect(toast).not.toHaveBeenCalled();
  });

  it('where the count shrinks below the page shown, reads the last page', async () => {
    const {fixture, component, fetchBookings} = await setup();
    fetchBookings.mockImplementation(async (_id: string, page: number) =>
      ({success: true, payload: {items: page === 1 ? [BOOKING] : [], count: 11}}));
    component.onPage({pageIndex: 3, pageSize: 10, length: 40});
    await settle(fixture);
    expect(fetchBookings).toHaveBeenLastCalledWith('c1', 1, 10, {});
    expect(component.page()).toBe(2);
  });
});
