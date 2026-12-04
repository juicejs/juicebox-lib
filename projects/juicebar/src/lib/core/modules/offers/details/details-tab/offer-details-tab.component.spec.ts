import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {Juice} from '../../../../shared/services/juice.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../../categories/categories.service';
import {GeocodingService} from '../../../locations/geocoding.service';
import {LocationsService} from '../../../locations/locations.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {OfferDetailsTabComponent} from './offer-details-tab.component';
import {VenuesService} from './venues.service';

interface Setup {
  offer?: Partial<Offer> | null;
  permissions?: Record<string, boolean>;
  amg?: boolean;
}

describe('OfferDetailsTabComponent', () => {
  async function setup({offer = {}, permissions = {update: true}, amg = false}: Setup = {}) {
    TestBed.configureTestingModule({
      imports: [OfferDetailsTabComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    TestBed.inject(Juice).setEndPoint('https://api.example');
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({...juicebox.getUser(), roles: [{role: 'offers:role', permissions}]});
    const stored: Offer | null = offer === null ? null : {
      _id: 'o1', type: 'event', name: {de_DE: 'Sommerfest', en_GB: 'Summer fest'}, slug: {de_DE: 'sommerfest', en_GB: 'summer-fest'},
      shortDescription: {en_GB: 'Fun', de_DE: 'Spaß'}, categories: ['c1'], isPrivate: false, public: false, archived: false,
      preview: true, startDate: new Date(2026, 5, 1, 18, 0), location: {street: 'Marienplatz 1', postcode: '80331', city: {de_DE: 'München', en_GB: 'Munich'}, country: 'DE'},
      attributes: {location: 'r1', venues: ['v1'], password: '', previewLink: 'de/bayern/fest/sommerfest', theme: 'blue'},
      ...offer,
    };
    const offers = TestBed.inject(OffersService);
    const get = vi.spyOn(offers, 'get').mockResolvedValue(stored ?? {success: false} as never);
    const updateOffer = vi.spyOn(offers, 'updateOffer').mockResolvedValue({success: true});
    const categories = vi.spyOn(TestBed.inject(CategoriesService), 'fetch').mockResolvedValue({success: true, payload: {count: 3, items: [
      {_id: 'c1', name: {de_DE: 'Feste', en_GB: 'Fests'}},
      {_id: 'c2', name: {en_GB: 'Child'}, parent_id: 'c1'},
      {_id: 'c3', name: 'Concerts'},
    ]}});
    vi.spyOn(TestBed.inject(LocationsService), 'fetch').mockResolvedValue({success: true, payload: {count: 2, locations: [
      {_id: 'r1', name: {en_GB: 'Bavaria'}}, {_id: 'r2', name: {de_DE: 'Hessen'}},
    ]}});
    vi.spyOn(TestBed.inject(VenuesService), 'fetch').mockResolvedValue({success: true, payload: {items: [
      {_id: 'v1', name: {en_GB: 'Arena', de_DE: 'Halle'}}, {_id: 'v2', name: {de_DE: 'Stadion'}},
    ]}});
    vi.spyOn(TestBed.inject(ConfigurationService), 'getByKey').mockResolvedValue(amg ? {success: true, payload: {}} : {success: false});
    const coordinates = vi.spyOn(TestBed.inject(GeocodingService), 'findCoordinates').mockResolvedValue({latitude: 48.1, longitude: 11.5});
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(OfferDetailsTabComponent);
    const component = fixture.componentInstance as any;
    const reload = vi.spyOn(component, 'reload').mockImplementation(() => undefined);
    fixture.autoDetectChanges();
    await settle(fixture, 5);
    const element = fixture.nativeElement as HTMLElement;
    const saveButton = () => element.querySelector<HTMLButtonElement>('.form-actions button')!;
    const save = async () => {
      saveButton().click();
      await settle(fixture, 5);
    };
    const sentData = () => updateOffer.mock.lastCall![1] as Record<string, any>;
    const label = (key: string) => TestBed.inject(OffersTranslationPipe).transform(key);
    return {fixture, component, element, form: component.form, get, updateOffer, categories, coordinates, toast, crumb, reload, saveButton, save, sentData, label};
  }

  it('reads the offer with its preview link in de_DE and shows it after the backend\'s address and "/de-de/"', async () => {
    const {get, element, crumb} = await setup();
    expect(get).toHaveBeenCalledWith('o1', {generatePreviewLink: true, language: 'de_DE'});
    const link = element.querySelector<HTMLAnchorElement>('.preview-text a')!;
    expect(link.getAttribute('href')).toBe('https://api.example/de-de/de/bayern/fest/sommerfest');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(crumb).toHaveBeenCalledWith({location: 'Offer', subject: 'Summer fest', link: '/main/offers'});
  });

  it('an offer in no billboard shows the example address', async () => {
    const {element} = await setup({offer: {attributes: {}}});
    expect(element.querySelector('.preview-text a')).toBeNull();
    expect(element.querySelector('.preview-text')!.textContent).toContain('https://api.example/de-de/countrySlug/regionSlug/billboardSlug/offerSlug');
  });

  it('offers the first-level categories among the first 100, by their name in its first language', async () => {
    const {categories, component} = await setup();
    expect(categories).toHaveBeenCalledWith([], 0, 100, {filters: {}});
    expect(component.categoryOptions()).toEqual([{id: 'c1', name: 'Feste'}, {id: 'c3', name: 'Concerts'}]);
  });

  it('names regions and venues in the admin\'s language, else "[XX]" and their first name; a venue is found by its English or German name', async () => {
    const {component} = await setup();
    expect(component.regionOptions()).toEqual([{id: 'r1', name: 'Bavaria'}, {id: 'r2', name: '[DE]Hessen'}]);
    expect(component.venueOptions().map((venue: any) => venue.name)).toEqual(['Arena', '[DE]Stadion']);
    component.venueSearch.set('STADI');
    expect(component.venueOptions().map((venue: any) => venue.id)).toEqual(['v1', 'v2']);
    component.form.controls.venues.setValue([]);
    expect(component.venueOptions().map((venue: any) => venue.id)).toEqual(['v2']);
  });

  it('without amgshop there is no "Additional display in category"; with it, the offer\'s additional categories are sent', async () => {
    const without = await setup();
    expect(without.element.textContent).not.toContain(without.label('additional_categories'));
    await without.save();
    expect(without.sentData()).not.toHaveProperty('additional_categories');
    TestBed.resetTestingModule();
    const amg = await setup({amg: true, offer: {additional_categories: ['c3']}});
    expect(amg.element.textContent).toContain(amg.label('additional_categories'));
    await amg.save();
    expect(amg.sentData()['additional_categories']).toEqual(['c3']);
  });

  it('saves a city kept per language with the admin\'s language\'s text replaced, and the address\'s coordinates', async () => {
    const {form, fixture, save, sentData, coordinates, reload, toast} = await setup();
    expect(form.controls.city.value).toBe('Munich');
    form.controls.city.setValue('Munich City');
    form.controls.city.markAsDirty();
    await settle(fixture);
    await save();
    expect(coordinates).toHaveBeenCalledWith('Marienplatz 1', 'Munich City', 'DE');
    expect(sentData()['location']).toEqual({street: 'Marienplatz 1', postcode: '80331', city: {de_DE: 'München', en_GB: 'Munich City'}, country: 'DE'});
    expect(sentData()['attributes']['coordinates']).toEqual({latitude: 48.1, longitude: 11.5});
    expect(toast).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalled();
  });

  it('a failed address look-up keeps the coordinates as read; nothing found sends none', async () => {
    const stored = {latitude: 1, longitude: 2};
    const {save, sentData, coordinates} = await setup({offer: {attributes: {location: 'r1', coordinates: stored}}});
    coordinates.mockRejectedValueOnce(new Error('The address search failed'));
    await save();
    expect(sentData()['attributes']['coordinates']).toEqual(stored);
    coordinates.mockResolvedValueOnce(null);
    await save();
    expect(sentData()['attributes']['coordinates']).toBeNull();
  });

  it('an offer without a location shows no address fields and is saved without one', async () => {
    const {element, save, sentData, coordinates} = await setup({offer: {location: undefined}});
    expect(element.querySelector('.form-row--address')).toBeNull();
    await save();
    expect(sentData()).not.toHaveProperty('location');
    expect(coordinates).not.toHaveBeenCalled();
  });

  it('an offer without a short description shows its other fields and an empty "Short description"', async () => {
    const {form} = await setup({offer: {shortDescription: undefined}});
    expect(form.controls.name.value).toBe('Summer fest');
    expect(form.controls.shortDescription.value).toBe('');
  });

  it('sends the texts with every language, the slug from the name, the dates in local time and the attributes as read', async () => {
    const {form, fixture, save, sentData} = await setup();
    form.patchValue({
      name: 'Grüße Fest 2026',
      startDate: {year: 2026, month: 12, day: 1},
      fromTime: {hour: 10, minute: 30, second: 0},
      endDate: null,
    });
    await settle(fixture);
    await save();
    const data = sentData();
    expect(data['name']).toEqual({de_DE: 'Sommerfest', en_GB: 'Grüße Fest 2026'});
    expect(data['slug']).toEqual({de_DE: 'sommerfest', en_GB: 'gruesse-fest-2026'});
    expect(data['shortDescription']).toEqual({en_GB: 'Fun', de_DE: 'Spaß'});
    expect(data['startDate']).toEqual(new Date(2026, 11, 1, 10, 30));
    expect(data['endDate']).toBeNull();
    expect(data['attributes']).toEqual({location: ['r1'], venues: ['v1'], password: '', theme: 'blue', coordinates: {latitude: 48.1, longitude: 11.5}});
    expect(data).toEqual(expect.objectContaining({isPrivate: false, public: false, archived: false, preview: true, type: 'event', categories: ['c1']}));
  });

  it('switching "Public" on while "Preview" is on switches "Preview" off, and it does not count as a change', async () => {
    const {component, form} = await setup();
    component.switchPublic(true);
    expect(component.isPublic()).toBe(true);
    expect(component.preview()).toBe(false);
    component.switchPreview(true);
    expect(component.isPublic()).toBe(false);
    component.archived.set(true);
    expect(form.dirty).toBe(false);
  });

  it('an empty name shows "You must include a name" and sends nothing; a short description of 301 characters neither', async () => {
    const {form, fixture, save, element, updateOffer, label} = await setup();
    form.controls.name.setValue('');
    await save();
    expect(updateOffer).not.toHaveBeenCalled();
    expect(element.textContent).toContain(label('include_name'));
    form.controls.name.setValue('Fest');
    form.controls.shortDescription.setValue('x'.repeat(301));
    await settle(fixture);
    await save();
    expect(updateOffer).not.toHaveBeenCalled();
    expect(element.textContent).toContain(label('text_too_long'));
  });

  it('"Save" is on with offers:role#updated alone, and off with neither permission', async () => {
    const updated = await setup({permissions: {updated: true}});
    expect(updated.saveButton().disabled).toBe(false);
    TestBed.resetTestingModule();
    const none = await setup({permissions: {}});
    expect(none.saveButton().disabled).toBe(true);
  });

  it('a refusal shows the backend\'s error titled "Error" and keeps the changes, still not saved', async () => {
    const {form, fixture, save, updateOffer, toast, reload, label} = await setup();
    updateOffer.mockResolvedValue({success: false, error: 'not_allowed'});
    form.controls.shortDescription.setValue('Changed');
    form.controls.shortDescription.markAsDirty();
    await settle(fixture);
    await save();
    expect(toast).toHaveBeenCalledWith('error', label('error'), label('not_allowed'));
    expect(reload).not.toHaveBeenCalled();
    expect(form.dirty).toBe(true);
    expect(form.controls.shortDescription.value).toBe('Changed');
  });

  it('where the offer cannot be read the form shows empty', async () => {
    const {form, element} = await setup({offer: null});
    expect(form.controls.name.value).toBe('');
    expect(element.querySelector('.form-row--address')).toBeNull();
  });
});
