import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {DashboardBooking} from './amg-dashboard.types';
import {OfferAmgDashboardComponent} from './offer-amg-dashboard.component';
import {formatGaugeFigure, gaugeFraction} from './gauge/amg-gauge.component';

function booking(number: number, extra: Partial<DashboardBooking> = {}): DashboardBooking {
  return {_id: 'b' + number, number, state: 'booked', icon: 'booked_green', places: 1, amount: 10,
    customer: {firstname: 'Ada', lastname: 'Lovelace'}, guests: [], services: [], ...extra};
}

const REPORT = {
  success: true,
  payload: {
    report: {
      bookings: [booking(2), booking(1)],
      additional_articles: [{name: {en_GB: 'Hotel'}, type: 'hotel', places: 3}],
      chart_data: {booked_places: 12, option_places: 3, canceled_places: 2},
      updated: '2026-03-05T14:07:09',
    },
    project_ids: [101, 102],
    event_codes: ['E1'],
    total_stock: 40,
    waiting_list_count: 4,
  },
};

describe('OfferAmgDashboardComponent', () => {
  // The labels this page added, until they are merged into the offers dictionary

  async function setup(report: any = REPORT) {
    TestBed.configureTestingModule({
      imports: [OfferAmgDashboardComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    const offers = TestBed.inject(OffersService);
    vi.spyOn(offers, 'get').mockResolvedValue({_id: 'o1', name: {en_GB: 'Rally'}, articles: []});
    const getDashboardReport = vi.spyOn(offers, 'getDashboardReport').mockResolvedValue(report);
    const filterStates = vi.spyOn(offers, 'filterStates').mockResolvedValue({
      success: true,
      payload: {bookings: [booking(7, {state: 'cancelled'})], additional_articles: [], chart_data: {booked_places: 5, option_places: 1, canceled_places: 1}, total_stock: 20},
    });
    const calculateWaitingList = vi.spyOn(offers, 'calculateWaitingList').mockResolvedValue({success: true, payload: {waiting_list_count: 9}});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(OfferAmgDashboardComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const buttonTexts = () => Array.from(element.querySelectorAll('.amg-states button')).map(button => button.textContent!.replace(/\s+/g, ' ').trim());
    return {fixture, element, component, getDashboardReport, filterStates, calculateWaitingList, toast, buttonTexts};
  }

  it('reads the report without update, shows four gauges, the articles and the counts, and "All data loaded!"', async () => {
    const {element, getDashboardReport, toast, buttonTexts} = await setup();
    expect(getDashboardReport).toHaveBeenCalledExactlyOnceWith('o1', undefined);
    expect(element.querySelectorAll('app-amg-gauge').length).toBe(4);
    expect(element.textContent).toContain('Hotel');
    expect(buttonTexts()).toEqual(['All17', 'Booked12', 'Option3', 'Canceled2', 'Update']);
    expect(element.textContent).toContain('05.03.26 - 14:07:09');
    expect(toast).toHaveBeenCalledWith('success', 'All data loaded!');
  });

  it('an answer without success shows the error and nothing else', async () => {
    const {element, toast} = await setup({success: false});
    expect(toast).toHaveBeenCalledWith('error', 'Error while fetching the bookings!');
    expect(element.textContent).not.toContain('All data loaded!');
  });

  it('"Canceled" without project ID or event code filters the bookings read once, and keeps the waiting list', async () => {
    const {component, fixture, filterStates, calculateWaitingList} = await setup();
    component.chooseState('cancelled');
    await settle(fixture);
    expect(filterStates).toHaveBeenCalledExactlyOnceWith(REPORT.payload.report.bookings, 'cancelled', null, null, 'o1');
    expect(calculateWaitingList).not.toHaveBeenCalled();
    expect(component.rows().map((row: DashboardBooking) => row._id)).toEqual(['b7']);
    expect(component.waitingList()).toBe(4);
  });

  it('state, project ID and event code work together; a project ID counts the waiting list again', async () => {
    const {component, fixture, filterStates, calculateWaitingList} = await setup();
    component.chooseProjectId('101');
    await settle(fixture);
    component.chooseEventCode('E1');
    await settle(fixture);
    component.chooseState('booked');
    await settle(fixture);
    expect(filterStates).toHaveBeenLastCalledWith(REPORT.payload.report.bookings, 'booked', '101', 'E1', 'o1');
    expect(calculateWaitingList).toHaveBeenLastCalledWith('o1', '101', 'E1');
    expect(component.waitingList()).toBe(9);
    expect(component.totalStock()).toBe(20);
    expect(component.places()).toEqual({booked: 5, option: 1, canceled: 1});
    component.chooseState('all');
    await settle(fixture);
    expect(filterStates).toHaveBeenLastCalledWith(REPORT.payload.report.bookings, 'all', '101', 'E1', 'o1');
  });

  it('"Update" chooses "All", clears the choices and reads the report once with update, running no filter', async () => {
    const {component, fixture, getDashboardReport, filterStates} = await setup();
    component.chooseProjectId('101');
    await settle(fixture);
    filterStates.mockClear();
    getDashboardReport.mockClear();
    await component.updateBookings();
    await settle(fixture);
    expect(getDashboardReport).toHaveBeenCalledExactlyOnceWith('o1', true);
    expect(filterStates).not.toHaveBeenCalled();
    expect(component.state()).toBe('all');
    expect(component.projectId()).toBe('');
    expect(component.eventCode()).toBe('');
  });

  it('lists 10 bookings to a page', async () => {
    const bookings = Array.from({length: 25}, (_, index) => booking(25 - index));
    const {component, fixture, element} = await setup({...REPORT, payload: {...REPORT.payload, report: {...REPORT.payload.report, bookings}}});
    expect(element.querySelectorAll('.amg-list tr.cdk-row:not(.amg-detail-row)').length).toBe(10);
    component.onPage({pageIndex: 2, pageSize: 10, length: 25});
    await settle(fixture);
    expect(element.querySelectorAll('.amg-list tr.cdk-row:not(.amg-detail-row)').length).toBe(5);
  });

  it('a customer without names has an empty cell; a guest with neither role nor internal flag an empty role', async () => {
    const guest = {name: 'Grace Hopper', email: 'grace@example.com', birthdate: '1990-12-09', sanction_list: {approved: true}};
    const bookings = [booking(1, {customer: {}, guests: [guest, {name: 'Intern', internal_participant: true}]})];
    const {component, fixture, element} = await setup({...REPORT, payload: {...REPORT.payload, report: {...REPORT.payload.report, bookings}}});
    expect(component.entries()[0].customer).toBe('');
    element.querySelector<HTMLButtonElement>('.amg-expand')!.click();
    await settle(fixture);
    const detail = component.entries()[1];
    expect(detail.guests.map((cells: {role: string}) => cells.role)).toEqual(['', 'Participant Internal']);
    expect(detail.guests[0].birthdate).toBe('09.12.1990');
    expect(detail.guests[0].sanction).toBe('OK');
    expect(element.querySelector('.amg-detail-row')!.textContent).toContain('Grace Hopper');
  });

  it('on localhost opens the booking\'s customer page in a new tab', async () => {
    const {component} = await setup();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    component.openBooking(booking(1, {_id: 'b1'}));
    expect(open).toHaveBeenCalledWith(
      window.location.hostname === 'localhost' ? '/main/bookings/details/b1/customer' : '/backend/main/bookings/details/b1/customer', '_blank');
  });
});

describe('AMG gauge', () => {
  it('writes figures under 10,000 in German style and larger ones in short form', () => {
    expect(formatGaugeFigure(1234)).toBe('1.234');
    expect(formatGaugeFigure(9999)).toBe('9.999');
    expect(formatGaugeFigure(12500)).toBe('12.5k');
  });

  it('fills the arc by the figure over the maximum, all of it at or above the maximum', () => {
    expect(gaugeFraction(10, 40)).toBe(0.25);
    expect(gaugeFraction(50, 40)).toBe(1);
    expect(gaugeFraction(4, 4)).toBe(1);
    expect(gaugeFraction(0, 0)).toBe(0);
  });
});
