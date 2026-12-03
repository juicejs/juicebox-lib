import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {OfferVisitorsComponent} from './offer-visitors.component';
import {OfferVisitor} from './offer-visitors.types';

function visitors(count: number): OfferVisitor[] {
  return Array.from({length: count}, (_, index) => ({id: 'c' + index, firstname: 'Ann', lastname: 'Lee ' + index, title: 'Dr', quantity: index + 1}));
}

describe('OfferVisitorsComponent', () => {
  async function setup(answer: Promise<unknown>) {
    TestBed.configureTestingModule({
      imports: [OfferVisitorsComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    const offers = TestBed.inject(OffersService);
    const get = vi.spyOn(offers, 'get').mockResolvedValue({_id: 'o1', name: {en_GB: 'Summer fest'}});
    const getVisitors = vi.spyOn(offers, 'getOfferVisitors').mockReturnValue(answer);
    const crumb = vi.spyOn(TestBed.inject(JuiceboxService), 'navigationEvent');
    const fixture = TestBed.createComponent(OfferVisitorsComponent);
    fixture.autoDetectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return {fixture, component: fixture.componentInstance as any, element, get, getVisitors, crumb};
  }

  it('reads every visitor at once with page 0 and page size 100, and shows them ten to a page', async () => {
    const {fixture, component, element, get, getVisitors, crumb} = await setup(Promise.resolve({owners: visitors(25), count: 25}));
    await settle(fixture);
    expect(get).toHaveBeenCalledWith('o1', {});
    expect(getVisitors).toHaveBeenCalledWith(0, 100, 'o1');
    expect(component.rows().length).toBe(10);
    expect(element.querySelector('app-paginator')).not.toBeNull();
    component.onPage({pageIndex: 2, pageSize: 10, length: 25});
    await settle(fixture);
    expect(component.rows().map((row: OfferVisitor) => row.lastname)).toEqual(['Lee 20', 'Lee 21', 'Lee 22', 'Lee 23', 'Lee 24']);
    expect(crumb).toHaveBeenCalledWith({location: 'Offer', subject: 'Summer fest', link: '/main/offers'});
  });

  it('shows the name and the quantity; Asset, Details and Actions stay empty', async () => {
    const {fixture, element} = await setup(Promise.resolve({owners: visitors(1), count: 1}));
    await settle(fixture);
    const cells = Array.from(element.querySelectorAll('tr[cdk-row] td')).map(cell => cell.textContent!.trim());
    expect(cells).toEqual(['Ann Lee 0', '', '1', '', '']);
    expect(element.querySelector('tr[cdk-row] button')).toBeNull();
  });

  it('shows a spinner in place of the page buttons while the visitors are read', async () => {
    const {fixture, element} = await setup(new Promise(() => undefined));
    await settle(fixture);
    expect(element.querySelector('app-progress-spinner')).not.toBeNull();
    expect(element.querySelector('app-paginator')).toBeNull();
  });

  it('when the visitors cannot be read, the spinner stops and the list stays empty', async () => {
    const {fixture, component, element} = await setup(Promise.reject(new Error('offline')));
    await settle(fixture);
    expect(element.querySelector('app-progress-spinner')).toBeNull();
    expect(component.rows()).toEqual([]);
  });

  it('a click on a row marks it', async () => {
    const {fixture, component, element} = await setup(Promise.resolve({owners: visitors(2), count: 2}));
    await settle(fixture);
    element.querySelectorAll<HTMLElement>('tr[cdk-row]')[1].querySelector('td')!.click();
    await settle(fixture);
    // The table marks the row of `activeId`, one customer's rows for two articles each on its own
    expect(component.marked()).toBe(1);
  });
});
