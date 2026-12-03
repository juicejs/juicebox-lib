import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {ListingStateService} from '../../../shared/components/listing-pane/listing-pane';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../categories/categories.service';
import {GeocodingService} from '../../locations/geocoding.service';
import {LocationsService} from '../../locations/locations.service';
import {OffersTranslationPipe} from '../i18n/offers.translation';
import {OffersService} from '../offers.service';
import {OfferCreateComponent} from './offer-create.component';

describe('OfferCreateComponent', () => {
  // The labels this group adds, until they are merged into the dictionary

  async function setup(created: unknown = {_id: 'new'}) {
    TestBed.configureTestingModule({
      imports: [OfferCreateComponent],
      providers: [...provideJuicebarTesting(), provideRouter([{path: '**', children: []}]), OffersTranslationPipe],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    const navigation = vi.spyOn(juicebox, 'navigationEvent');
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const categories = vi.spyOn(TestBed.inject(CategoriesService), 'fetch').mockResolvedValue({
      success: true,
      payload: {items: [
        {_id: 'c1', name: 'Music', children: [{_id: 'c2', name: 'Rock', children: [{_id: 'c3', name: 'Punk'}]}]},
        {_id: 'c2', name: 'Rock'},
      ], count: 2},
    });
    const regions = vi.spyOn(TestBed.inject(LocationsService), 'fetch').mockResolvedValue({
      success: true,
      payload: {locations: [{_id: 'r1', name: {en_GB: 'Bavaria'}}, {_id: 'r2', name: {de_DE: 'Hessen'}}], count: 2},
    });
    const coordinates = vi.spyOn(TestBed.inject(GeocodingService), 'coordinatesOf').mockResolvedValue({latitude: 52.5, longitude: 13.4});
    const createOffer = vi.spyOn(TestBed.inject(OffersService), 'createOffer').mockResolvedValue(created as never);
    const forget = vi.spyOn(TestBed.inject(ListingStateService), 'forget');
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(OfferCreateComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const component = fixture.componentInstance as any;
    const element = fixture.nativeElement as HTMLElement;
    const createButton = () => element.querySelector<HTMLButtonElement>('.form-actions button')!;
    return {
      fixture, element, component, controls: component.form.controls, navigation, toast, categories, regions,
      coordinates, createOffer, forget, navigate, createButton,
    };
  }

  it('shows "Offer" and "Create Offer", reads the categories and regions, every switch off and no type chosen', async () => {
    const {component, controls, navigation, categories, regions, element} = await setup();
    expect(navigation).toHaveBeenCalledWith({location: 'Offer', subject: 'Create Offer', link: '/main/offers'});
    expect(categories).toHaveBeenCalledWith([], 0, 100, {filters: {}});
    expect(regions).toHaveBeenCalledWith(0, 0, {filters: {type: 'region'}});
    // The categories with the children they list, each once
    expect(component.categories().map((category: any) => category.id)).toEqual(['c1', 'c2', 'c3']);
    expect(component.regions()).toEqual([{id: 'r1', name: 'Bavaria'}, {id: 'r2', name: '[DE]Hessen'}]);
    expect(controls.type.value).toBeNull();
    expect(Array.from(element.querySelectorAll<HTMLInputElement>('.toggle-input')).every(toggle => !toggle.checked)).toBe(true);
  });

  it('"Create" with an empty name shows "You must include a name" and sends nothing', async () => {
    const {element, createButton, createOffer, fixture} = await setup();
    createButton().click();
    await settle(fixture);
    expect(element.textContent).toContain('You must include a name');
    expect(createOffer).not.toHaveBeenCalled();
  });

  it('a short description of 101 characters shows "Text is too long" and keeps "Create" from sending', async () => {
    const {element, controls, createButton, createOffer, fixture} = await setup();
    controls.name.setValue('Sommer Fest');
    controls.shortDescription.setValue('x'.repeat(101));
    createButton().click();
    await settle(fixture);
    expect(element.textContent).toContain('Text is too long');
    expect(createOffer).not.toHaveBeenCalled();
  });

  it('creating "Sommer Fest" sends its slug, the untouched switches left out, then opens the listing afresh without a notice', async () => {
    const {component, controls, createOffer, navigate, forget, toast, coordinates} = await setup();
    controls.name.setValue('Sommer Fest');
    await component.create();
    expect(coordinates).not.toHaveBeenCalled();
    expect(createOffer).toHaveBeenCalledWith({
      name: {en_GB: 'Sommer Fest'},
      slug: {en_GB: 'sommer-fest'},
      shortDescription: {en_GB: ''},
      startDate: null,
      endDate: null,
      public: undefined,
      preview: undefined,
      location: {street: undefined, postcode: undefined, city: {en_GB: ''}, country: undefined},
      attributes: {location: '', password: '', coordinates: ''},
      archived: undefined,
      type: undefined,
      categories: undefined,
    });
    expect(forget).toHaveBeenCalledWith('offers');
    expect(navigate).toHaveBeenCalledWith('/main/offers');
    expect(toast).not.toHaveBeenCalled();
    expect(component.form.dirty).toBe(false);
  });

  it('sends each date with its time in the browser\'s time zone, at midnight without one; a time without a date sends none', async () => {
    const {component, controls, createOffer} = await setup();
    controls.name.setValue('Sommer Fest');
    controls.startDate.setValue({year: 2026, month: 12, day: 1});
    controls.fromTime.setValue({hour: 10, minute: 0, second: 0});
    controls.toTime.setValue({hour: 18, minute: 0, second: 0});
    await component.create();
    const sent = createOffer.mock.lastCall![0] as any;
    expect(sent.startDate).toEqual(new Date(2026, 11, 1, 10, 0, 0));
    expect(sent.endDate).toBeNull();
    controls.fromTime.setValue(null);
    controls.endDate.setValue({year: 2026, month: 11, day: 20});
    await component.create();
    const again = createOffer.mock.lastCall![0] as any;
    expect(again.startDate).toEqual(new Date(2026, 11, 1));
    expect(again.endDate).toEqual(new Date(2026, 10, 20, 18, 0, 0));
  });

  it('a date typed as dd-mm-yyyy is taken and shown in that form; other text counts as no date and stops nothing', async () => {
    const {element, controls, fixture, component} = await setup();
    const field = element.querySelector<HTMLInputElement>('app-datepicker input')!;
    field.value = '01-12-2026';
    field.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(controls.startDate.value).toEqual({year: 2026, month: 12, day: 1});
    field.value = 'soon';
    field.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect((component as any).dateOf(controls.startDate.value, null)).toBeNull();
    expect((component as any).blocked()).toBe(controls.name.invalid);
  });

  it('Preview switched on while Public is on switches Public off, and the reverse', async () => {
    const {component} = await setup();
    component.setPublic(true);
    component.setPreview(true);
    expect(component.isPublic()).toBe(false);
    component.setPublic(true);
    expect(component.preview()).toBe(false);
  });

  it('with a street, a city and a country the coordinates are looked up before the offer is sent', async () => {
    const {component, controls, coordinates, createOffer} = await setup();
    controls.name.setValue('Sommer Fest');
    controls.street.setValue('Hauptstraße 1');
    controls.city.setValue('Berlin');
    controls.country.setValue('DE');
    controls.location.setValue(['r1', 'r2']);
    await component.create();
    expect(coordinates).toHaveBeenCalledWith('Hauptstraße 1', 'Berlin', 'DE');
    const sent = createOffer.mock.lastCall![0] as any;
    expect(sent.location).toEqual({street: 'Hauptstraße 1', postcode: undefined, city: {en_GB: 'Berlin'}, country: 'DE'});
    expect(sent.attributes).toEqual({location: ['r1', 'r2'], password: '', coordinates: {latitude: 52.5, longitude: 13.4}});
  });

  it('a refused offer leaves the page as it is, unsaved; switching only Archived counts as no change', async () => {
    const refused = await setup(false);
    refused.controls.name.setValue('Sommer Fest');
    refused.controls.name.markAsDirty();
    await refused.component.create();
    expect(refused.navigate).not.toHaveBeenCalled();
    expect(refused.component.form.dirty).toBe(true);
    expect(refused.component.sending()).toBe(false);
    TestBed.resetTestingModule();
    const {component} = await setup();
    component.setArchived(true);
    expect(component.form.dirty).toBe(false);
  });
});
