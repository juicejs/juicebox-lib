import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {dealsListed, eventsStock, projectFigures, reportFigures, reportTime} from './amg-deals-shared';
import {AmgDealsService} from './amg-deals.service';
import {ZohoDeal} from './amg-deals.types';
import {DealDetailsDialogComponent} from './deal-details-dialog.component';
import {OfferAmgDealsComponent} from './offer-amg-deals.component';
import {axisTicks} from './products-chart/amg-products-chart.component';

function deal(state: string, projectId: string, extra: Partial<ZohoDeal> = {}): ZohoDeal {
  return {state, places: 2, customer: {name: 'Ada Lovelace'}, products: [{full_name: 'Rally', project_id: projectId}],
    contacts: [], url: 'https://crm.example.com/deal', ...extra};
}

const ARTICLES: Record<string, Partial<Article>> = {
  a1: {_id: 'a1', type: 'event', attributes: {projectId: 'P1'}, stocks: [{strategy: 'x', total: 20}]},
  a2: {_id: 'a2', type: 'event', attributes: {projectId: 'P2'}, stocks: [{strategy: 'x', total: 30}]},
  a3: {_id: 'a3', type: 'event', attributes: {projectId: 'P1'}, stocks: []},
  a4: {_id: 'a4', type: 'hotel', attributes: {projectId: 'P1'}, stocks: [{strategy: 'x', total: 99}]},
};

describe('AMG deals', () => {
  it('the total sales are the report\'s counts of the booked states', () => {
    expect(reportFigures({'Gebucht': 4, 'Komplett abgerechnet': 2, 'Storniert': 1, 'Gebucht |  Mit Anzahlung': 1})).toEqual(
      {sales: 7, reserved: undefined, storno: 1});
    expect(reportFigures({'Option': 0, 'Qualifikation': 3}).reserved).toBe(3);
  });

  it('the events\' stock is the first stock\'s total of each event article, 0 without stocks', () => {
    const articles = Object.values(ARTICLES) as Article[];
    expect(eventsStock(articles)).toBe(50);
    expect(eventsStock(articles, 'P1')).toBe(20);
  });

  it('"Paid" lists the deals in "Komplett abgerechnet", of the project ID chosen', () => {
    const deals = [deal('Komplett abgerechnet', 'P1'), deal('Komplett abgerechnet', 'P2'), deal('Gebucht', 'P1')];
    expect(dealsListed(deals, 'paid', '')).toEqual([deals[0], deals[1]]);
    expect(dealsListed(deals, 'paid', 'P1')).toEqual([deals[0]]);
    expect(dealsListed(deals, 'reserved', '')).toEqual([]);
  });

  it('a project\'s figures count its deals\' places by the one set of booked states', () => {
    const deals = [deal('Gebucht |  Mit Anzahlung', 'P1'), deal('Qualifikation', 'P1'), deal('Storniert', 'P1'), deal('Gebucht', 'P2')];
    expect(projectFigures(deals, 'P1')).toEqual({sales: 2, reserved: 2, storno: 2});
  });

  it('writes the report\'s time as the old page did', () => {
    expect(reportTime('2026-03-05T14:07:00')).toBe('05.03.2026. 14:07');
  });

  it('the chart\'s axis runs to a round number', () => {
    expect(axisTicks(0)).toEqual([0]);
    expect(axisTicks(23)).toEqual([0, 5, 10, 15, 20, 25]);
  });
});

describe('OfferAmgDealsComponent', () => {
  // The labels this page added, until they are merged into the offers dictionary

  async function setup(deals: ZohoDeal[]) {
    TestBed.configureTestingModule({
      imports: [OfferAmgDealsComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(OffersService), 'get').mockResolvedValue({_id: 'o1', name: {en_GB: 'Rally'}, articles: ['a1', 'a2', 'a3', 'a4']});
    const getEventReport = vi.spyOn(TestBed.inject(AmgDealsService), 'getEventReport').mockResolvedValue({
      deals,
      states: {'Gebucht': 4, 'Komplett abgerechnet': 2},
      products: {'Rally': 6},
      updated: '2026-03-05T14:07:00',
    });
    const get = vi.spyOn(TestBed.inject(ArticlesService), 'get').mockImplementation(async (id: string) =>
      ({success: true, payload: ARTICLES[id] as Article}));
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(OfferAmgDealsComponent);
    fixture.autoDetectChanges();
    await settle(fixture, 5);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const buttonTexts = () => Array.from(element.querySelectorAll('.amg-states button')).map(button => button.textContent!.replace(/\s+/g, ' ').trim());
    const rows = () => element.querySelectorAll<HTMLTableRowElement>('.amg-list tr.cdk-row:not(.amg-detail-row)');
    return {fixture, element, component, getEventReport, get, open, buttonTexts, rows};
  }

  it('reads the report without options or update, the stock of the event articles, and shows the counts', async () => {
    const {element, component, getEventReport, buttonTexts} = await setup([deal('Gebucht', 'P1', {origin: 'shop'})]);
    expect(getEventReport).toHaveBeenCalledExactlyOnceWith('o1', undefined, undefined);
    expect(element.querySelectorAll('app-amg-gauge').length).toBe(3);
    expect(component.stock()).toBe(50);
    expect(buttonTexts()).toEqual(['All6', 'Paid2', 'Booked4', 'Reserved', 'New', 'Storno', 'Update']);
    expect(element.textContent).toContain('05.03.2026. 14:07');
    expect(component.projectIds()).toEqual(['P1', 'P2']);
    expect(element.querySelector('.amg-list app-icon[icon="public"]')).not.toBeNull();
  });

  it('a report without deals shows 0 for "All", "Reserved" and "Storno" and offers no project ID', async () => {
    const {buttonTexts, component} = await setup([]);
    expect(buttonTexts()).toEqual(['All0', 'Paid', 'Booked', 'Reserved0', 'New', 'Storno0', 'Update']);
    expect(component.projectIds()).toEqual([]);
    expect(component.bars().map((bar: {name: string}) => bar.name)).toEqual(['Loading']);
  });

  it('choosing a project ID lists its deals and works its figures and stock out', async () => {
    const {component, fixture, rows} = await setup([deal('Gebucht |  Mit Anzahlung', 'P1'), deal('Gebucht', 'P2'), deal('Option', 'P1')]);
    await component.applyFilters({projectId: 'P1'});
    await settle(fixture);
    expect(rows().length).toBe(2);
    expect(component.figures()).toEqual({sales: 2, reserved: 2, storno: 0});
    expect(component.stock()).toBe(20);
    component.chooseFilter('reserved');
    await settle(fixture);
    expect(rows().length).toBe(1);
  });

  it('"Update" reads the report once with update and shows all deals, "All" and no project ID', async () => {
    const {component, fixture, getEventReport} = await setup([deal('Gebucht', 'P1'), deal('Gebucht', 'P2')]);
    await component.applyFilters({projectId: 'P1'});
    getEventReport.mockClear();
    await component.updateBookings();
    await settle(fixture);
    expect(getEventReport).toHaveBeenCalledExactlyOnceWith('o1', undefined, true);
    expect(component.filter()).toBe('all');
    expect(component.projectId()).toBe('');
    expect(component.listed().length).toBe(2);
  });

  it('lists 10 deals to a page', async () => {
    const {rows} = await setup(Array.from({length: 25}, () => deal('Gebucht', 'P1')));
    expect(rows().length).toBe(10);
  });

  it('a click on a row opens its dialog; the arrow only opens the details, and the Zoho button only Zoho', async () => {
    const languages = [{name: 'One', language: 'German', allergies: 'Nuts'}];
    const deals = [deal('Gebucht', 'P1', {contacts: languages}), deal('Gebucht', 'P1', {contacts: [{name: 'Two', language: 'French'}]})];
    const {fixture, element, open, rows} = await setup(deals);
    rows()[0].querySelector<HTMLElement>('td:nth-child(3)')!.click();
    expect(open).toHaveBeenCalledExactlyOnceWith(DealDetailsDialogComponent, {data: deals[0], width: '800px'});
    open.mockClear();

    rows()[0].querySelector<HTMLButtonElement>('.amg-expand')!.click();
    await settle(fixture);
    rows()[1].querySelector<HTMLButtonElement>('.amg-expand')!.click();
    await settle(fixture);
    const details = element.querySelectorAll('.amg-detail-row');
    expect(details.length).toBe(2);
    expect(details[0].textContent).toContain('Nuts');
    expect(details[1].textContent).toContain('French');
    expect(open).not.toHaveBeenCalled();

    const windowOpen = vi.spyOn(window, 'open').mockReturnValue(null);
    rows()[0].querySelector<HTMLButtonElement>('button[app-button]')!.click();
    expect(windowOpen).toHaveBeenCalledWith('https://crm.example.com/deal', '_blank');
    expect(open).not.toHaveBeenCalled();
  });
});

describe('DealDetailsDialogComponent', () => {

  it('is titled with the customer\'s name and lists the contacts and products, an empty table without text', async () => {
    TestBed.configureTestingModule({
      imports: [DealDetailsDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: DIALOG_DATA, useValue: deal('Gebucht', 'P1', {
          contacts: [{name: 'Grace Hopper', role: 'Driver', birthdate: '09.12.1990'}],
          products: [{name: 'Rally', state: 'Storniert', places: 2, price: 100}],
        })},
        {provide: DialogRef, useValue: {close: vi.fn()}},
      ],
    });
    signInTestUser();
    const fixture = TestBed.createComponent(DealDetailsDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('app-dialog-title')!.textContent).toContain('Ada Lovelace');
    expect(element.textContent).toContain('Guests');
    expect(element.textContent).toContain('Grace Hopper');
    expect(element.textContent).toContain('09.12.1990');
    expect(element.textContent).toContain('Options');
    expect(element.querySelector('.deal-tone-red')).not.toBeNull();
    expect(element.textContent).not.toContain('No data');
  });
});
