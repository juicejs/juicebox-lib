import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../ui-components';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../categories/categories.service';
import {OffersTranslationPipe} from '../i18n/offers.translation';
import {OffersService} from '../offers.service';
import {Offer} from '../offers.types';
import {dateOnly, offerCity, offerCopy} from './offer-rows';
import {OfferListingService} from './offer-listing.service';
import {OffersListingComponent} from './offers-listing.component';

interface SetupOptions {
  offers?: Offer[];
  count?: number;
  permissions?: Record<string, Record<string, boolean>>;
}

const SUMMER: Offer = {
  _id: 'o1', type: 'seminar', name: {en_GB: 'Summer Fest'}, slug: {en_GB: 'summer-fest'},
  location: {street: 'Hauptstraße 1', city: {en_GB: 'Berlin', de_DE: 'Berlin'}, country: 'DE'},
  startDate: '2026-12-01T10:00:00', attributes: {password: ''}, articles: ['a1'],
};

describe('OffersListingComponent', () => {
  // The labels this group adds, until they are merged into the dictionary

  async function setup({offers = [SUMMER], count, permissions = {}}: SetupOptions = {}) {
    TestBed.configureTestingModule({
      imports: [OffersListingComponent],
      providers: [...provideJuicebarTesting(), provideRouter([{path: '**', children: []}]), OffersTranslationPipe],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({
      _id: 'u1', organisation_id: 'org1', attributes: {},
      roles: Object.entries(permissions).map(([role, granted]) => ({role, permissions: granted})),
    });
    const service = TestBed.inject(OffersService);
    const fetchOffers = vi.spyOn(service, 'fetchOffers').mockImplementation(async () => ({offers, count: count ?? offers.length}));
    const searchOffers = vi.spyOn(service, 'searchOffers').mockResolvedValue({success: true, items: offers});
    const createOffer = vi.spyOn(service, 'createOffer').mockResolvedValue({_id: 'copy'} as never);
    const categories = vi.spyOn(TestBed.inject(CategoriesService), 'fetch').mockResolvedValue({
      success: true,
      payload: {items: [{_id: 'c1', name: 'Music'}, {_id: 'c2', name: 'Rock', parent_id: 'c1'}], count: 2},
    });
    const listing = TestBed.inject(OfferListingService);
    const deleteOffer = vi.spyOn(listing, 'deleteOffer').mockResolvedValue({success: true});
    const getExport = vi.spyOn(listing, 'getExport').mockResolvedValue('file');
    const download = vi.spyOn(juicebox, 'downloadBlob').mockImplementation(() => undefined);
    const navigation = vi.spyOn(juicebox, 'navigationEvent');
    const actionButtons = vi.spyOn(juicebox, 'setActionButtons');
    const confirmed = new Subject<boolean>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockImplementation(() => ({closed: confirmed}) as never);
    await TestBed.inject(Router).navigateByUrl('/main/offers');
    const fixture = TestBed.createComponent(OffersListingComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    return {
      fixture, element, component: fixture.componentInstance as any, juicebox, fetchOffers, searchOffers, createOffer,
      categories, deleteOffer, getExport, download, navigation, actionButtons, open, confirmed,
    };
  }

  it('reads the first page of 10 offers that are not archived, under "Offers" and "All Offers" without a link', async () => {
    const {fetchOffers, navigation, categories} = await setup();
    expect(fetchOffers).toHaveBeenLastCalledWith(0, 10, {archived: false});
    expect(navigation).toHaveBeenCalledWith({location: 'Offers', subject: 'All Offers', link: null});
    expect(categories).toHaveBeenCalledWith([], 0, 100, {filters: {}});
  });

  it('shows the type by its label, the city, the name with its language and the dates as day, month and year', async () => {
    const {element} = await setup({offers: [SUMMER, {_id: 'o2', name: {}, location: {city: null}}]});
    const text = element.textContent ?? '';
    expect(text).toContain('Seminar');
    expect(text).toContain('Berlin');
    expect(text).toContain('[EN]');
    expect(text).toContain('Summer Fest');
    expect(text).toContain('01.12.2026');
    expect(text).toContain('Web');
    expect(text).toContain('Missing name translation');
  });

  it('choosing a page size reads the first page with that size', async () => {
    const {component, fetchOffers} = await setup();
    component.page.set(3);
    component.onPage({pageIndex: 2, pageSize: 20, length: 40});
    expect(fetchOffers).toHaveBeenLastCalledWith(0, 20, {archived: false});
  });

  it('choosing "Event" on the third page of all offers, with 12 events, ends on the second page', async () => {
    const {fixture, component, fetchOffers} = await setup();
    fetchOffers.mockImplementation(async (page: number) => ({offers: page === 1 ? [SUMMER, SUMMER] : [], count: 12}));
    component.page.set(3);
    component.selectType('event');
    await settle(fixture);
    expect(fetchOffers).toHaveBeenCalledWith(2, 10, {archived: false, type: 'event'});
    expect(fetchOffers).toHaveBeenLastCalledWith(1, 10, {archived: false, type: 'event'});
    expect(component.page()).toBe(2);
    component.selectType('All');
    expect(fetchOffers).toHaveBeenLastCalledWith(1, 10, {archived: false});
  });

  it('typing in the Name header lists the offers found from page 1, archived ones too, counting those found', async () => {
    const {component, searchOffers, fetchOffers} = await setup({offers: [SUMMER, SUMMER, SUMMER]});
    component.page.set(3);
    component.selectType('seminar');
    await Promise.resolve();
    component.typed('name', 'rock');
    expect(searchOffers).toHaveBeenLastCalledWith(0, 10,
      {property: 'name', fullText: true, language: 'en_GB', term: 'rock'}, {archived: false, type: 'seminar'});
    await new Promise(resolve => setTimeout(resolve));
    expect(component.page()).toBe(1);
    expect(component.count()).toBe(3);
    // The archived switch afterwards lists the offers without the text, which stays in the field
    component.setShowArchived(true);
    expect(fetchOffers).toHaveBeenLastCalledWith(0, 10, {archived: true, type: 'seminar'});
    expect(component.typedName()).toBe('rock');
  });

  it('on the third page, "Show archived" lists only archived offers from the first page', async () => {
    const {component, fetchOffers} = await setup();
    component.page.set(3);
    component.setShowArchived(true);
    expect(fetchOffers).toHaveBeenLastCalledWith(0, 10, {archived: true});
    expect(component.page()).toBe(1);
  });

  it('"Search categories" shows only with events:role#additional and offers the first-level categories', async () => {
    const without = await setup();
    expect(without.element.textContent).not.toContain('Search categories');
    TestBed.resetTestingModule();
    const {element, component, fetchOffers} = await setup({permissions: {'events:role': {additional: true}}});
    expect(element.textContent).toContain('Search categories');
    expect(component.categories()).toEqual([{id: 'c1', name: 'Music'}]);
    component.selectCategory('c1');
    expect(fetchOffers).toHaveBeenLastCalledWith(0, 10, {archived: false, category: 'c1'});
    component.selectCategory('All');
    expect(fetchOffers).toHaveBeenLastCalledWith(0, 10, {archived: false});
  });

  it('sorting by Name sends the column, the direction and the language, and keeps the page', async () => {
    const {component, fetchOffers} = await setup({count: 30});
    component.page.set(2);
    component.onSort({prop: 'name', dir: 'asc'});
    expect(fetchOffers).toHaveBeenLastCalledWith(1, 10, {archived: false, sort: {prop: 'name', dir: 'asc'}, language: 'en_GB'});
  });

  it('a click on an offer opens its Details tab', async () => {
    const {component} = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.open(component.rows()[0]);
    expect(navigate).toHaveBeenCalledWith(['/main/offers/details', 'o1', 'offer-details']);
  });

  it('"Add new" needs offers:role#create; copy and delete are off without their permissions', async () => {
    const {actionButtons, element} = await setup();
    expect(actionButtons).toHaveBeenCalledWith([expect.objectContaining({title: 'Add new', permissions: 'offers:role#create'})]);
    const buttons = Array.from(element.querySelectorAll<HTMLButtonElement>('.dt-row-actions button'));
    expect(buttons.length).toBe(2);
    expect(buttons.every(button => button.disabled)).toBe(true);
  });

  it('copying creates "Summer Fest(1)" from a copy of the row and reads the listing again', async () => {
    const {component, createOffer, fetchOffers} = await setup({permissions: {'offers:role': {updated: true}}});
    fetchOffers.mockClear();
    const row = component.rows()[0];
    await component.copy(row);
    const sent = createOffer.mock.lastCall![0] as Offer;
    expect(sent.name).toEqual({en_GB: 'Summer Fest(1)'});
    expect(sent.slug).toEqual({en_GB: 'summer-fest1'});
    expect(sent.location).toEqual(SUMMER.location);
    expect(row.offer.name).toEqual({en_GB: 'Summer Fest'});
    expect(fetchOffers).toHaveBeenCalledWith(0, 10, {archived: false});
  });

  it('"Delete offer?" OK deletes and reads the listing again with the type and sort chosen; Cancel deletes nothing', async () => {
    const {component, open, confirmed, deleteOffer, fetchOffers} = await setup({permissions: {'offers:role': {delete: true}}});
    component.selectType('event');
    component.onSort({prop: 'name', dir: 'desc'});
    await new Promise(resolve => setTimeout(resolve));
    component.delete(component.rows()[0]);
    expect(open.mock.lastCall![1]).toEqual({data: {completeMessage: 'Delete offer?', excludeQuestionMark: true, destructive: true}});
    confirmed.next(false);
    expect(deleteOffer).not.toHaveBeenCalled();
    fetchOffers.mockClear();
    confirmed.next(true);
    await new Promise(resolve => setTimeout(resolve));
    expect(deleteOffer).toHaveBeenCalledWith('o1');
    expect(fetchOffers).toHaveBeenLastCalledWith(0, 10,
      {archived: false, type: 'event', sort: {prop: 'name', dir: 'desc'}, language: 'en_GB'});
  });

  it('the export button shows for an offer with assets to staff with events:role#export, and saves export.xlsx', async () => {
    const withAssets = {...SUMMER, assets: ['as1']};
    const without = await setup({permissions: {'events:role': {export: true}}});
    expect(without.element.querySelectorAll('.dt-row-actions button').length).toBe(2);
    TestBed.resetTestingModule();
    const {element, component, confirmed, getExport, download} = await setup({offers: [withAssets], permissions: {'events:role': {export: true}}});
    expect(element.querySelectorAll('.dt-row-actions button').length).toBe(3);
    component.exportSeating(component.rows()[0]);
    confirmed.next(true);
    await new Promise(resolve => setTimeout(resolve));
    expect(getExport).toHaveBeenCalledWith('owners:excel:export', {
      columns: ['firstname', 'lastname', 'asset', 'block', 'seat', 'row', 'quantity'],
      filters: {organisation_id: 'org1', offer: withAssets},
    });
    expect(download).toHaveBeenCalledWith(expect.any(Blob), 'export.xlsx');
  });
});

describe('offer rows', () => {
  it('Location shows the city in the admin\'s language, a plain city as it stands and else nothing (for "Web")', () => {
    expect(offerCity({city: {en_GB: 'Berlin'}}, 'en_GB')).toBe('Berlin');
    expect(offerCity({city: {en_GB: 'Berlin'}}, 'de_DE')).toBe('');
    expect(offerCity({city: 'Zagreb'}, 'de_DE')).toBe('Zagreb');
    expect(offerCity([{city: {de_DE: 'Köln'}}], 'de_DE')).toBe('Köln');
    expect(offerCity({city: null}, 'en_GB')).toBe('');
    expect(offerCity(undefined, 'en_GB')).toBe('');
  });

  it('a copy of an offer named only in German is named in German, with a slug also where it had none', () => {
    const offer: Offer = {_id: 'o1', name: {de_DE: 'Sommerfest'}};
    const copy = offerCopy(offer, 'en_GB', text => text.toLowerCase().replace(/[^a-z0-9]/g, ''));
    expect(copy.name).toEqual({de_DE: 'Sommerfest(1)'});
    expect(copy.slug).toEqual({de_DE: 'sommerfest1'});
    expect(offer.name).toEqual({de_DE: 'Sommerfest'});
  });

  it('dates show as day, month and year, nothing without one', () => {
    expect(dateOnly('2026-12-01T10:00:00')).toBe('01.12.2026');
    expect(dateOnly(null)).toBe('');
  });
});
