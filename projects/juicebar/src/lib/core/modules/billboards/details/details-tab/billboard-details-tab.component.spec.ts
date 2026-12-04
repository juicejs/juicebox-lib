import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {Juice} from '../../../../shared/services/juice.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../../categories/categories.service';
import {GeocodingService} from '../../../locations/geocoding.service';
import {LocationsService} from '../../../locations/locations.service';
import {BillboardsService} from '../../billboards.service';
import {Billboard} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {BillboardDetailsTabComponent} from './billboard-details-tab.component';

const MARKET: Billboard = {
  _id: 'b1', title: {de_DE: 'Markt', en_GB: 'Market'}, slug: {de_DE: 'markt', en_GB: 'market'}, categories: ['c1'],
  selected: true, public: false, preview: true,
  attributes: {
    password: 'secret', previewLink: 'deutschland/berlin/markt', coordinates: {latitude: 1, longitude: 2},
    contact: {name: 'Markt GmbH', email: 'info@markt.de', street: 'Hauptstraße 1', city: 'Berlin', country: 'DE', location: ['r1']},
    aboutUs: {en_GB: 'About'},
  },
};

describe('BillboardDetailsTabComponent', () => {
  // The labels this group adds, until they are merged into the dictionary

  async function setup(billboard: Billboard | null = MARKET) {
    TestBed.configureTestingModule({
      imports: [BillboardDetailsTabComponent],
      providers: [
        ...provideJuicebarTesting(),
        BillboardsTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'b1'})}}}},
      ],
    });
    signInTestUser();
    TestBed.inject(Juice).setEndPoint('https://api.example');
    const juicebox = TestBed.inject(JuiceboxService);
    const service = TestBed.inject(BillboardsService);
    const get = vi.spyOn(service, 'get').mockResolvedValue(billboard ? {success: true, payload: billboard} : {success: false});
    const updateBillboard = vi.spyOn(service, 'updateBillboard').mockResolvedValue({success: true});
    const categories = vi.spyOn(TestBed.inject(CategoriesService), 'fetch').mockResolvedValue({success: true, payload: {count: 2, items: [
      {_id: 'c1', name: {en_GB: 'Food'}},
      {_id: 'c2', name: 'Drinks', parent_id: 'c1'},
    ]}});
    const regions = vi.spyOn(TestBed.inject(LocationsService), 'fetch').mockResolvedValue({success: true, payload: {count: 2, locations: [
      {_id: 'r1', name: {en_GB: 'Bavaria'}}, {_id: 'r2', name: {de_DE: 'Hessen'}},
    ]}});
    const coordinates = vi.spyOn(TestBed.inject(GeocodingService), 'findCoordinates').mockResolvedValue({latitude: 52.5, longitude: 13.4});
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(BillboardDetailsTabComponent);
    fixture.autoDetectChanges();
    await settle(fixture, 5);
    const component = fixture.componentInstance as any;
    const element = fixture.nativeElement as HTMLElement;
    const controls = component.form.controls;
    const save = async () => {
      element.querySelector<HTMLButtonElement>('.form-actions button')!.click();
      await settle(fixture, 5);
    };
    const toggles = () => Array.from(element.querySelectorAll<HTMLInputElement>('.toggle-input'));
    return {fixture, component, element, controls, get, updateBillboard, categories, regions, coordinates, toast, crumb, save, toggles};
  }

  it('reads the billboard with its preview link in German, the categories with `parents` and the regions', async () => {
    const {get, categories, regions, component, crumb} = await setup();
    expect(get).toHaveBeenCalledWith('b1', {generatePreviewUrl: true, language: 'de_DE'});
    expect(categories).toHaveBeenCalledWith([], 0, 100, {filters: {parents: true}});
    expect(regions).toHaveBeenCalledWith(0, 0, {filters: {type: 'region'}});
    // Listed as the old list showed them ("[EN] Food"), chosen by the name alone
    expect(component.categoryOptions()).toEqual([{id: 'c1', name: 'Food', label: '[EN] Food'}, {id: 'c2', name: 'Drinks', label: 'Drinks'}]);
    expect(component.regionOptions()).toEqual([{id: 'r1', name: 'Bavaria'}, {id: 'r2', name: '[DE]Hessen'}]);
    expect(crumb).toHaveBeenCalledWith({location: 'Billboards', subject: 'Market', link: '/main/billboards'});
  });

  it('shows the fields with their labels and the billboard\'s values', async () => {
    const {element, controls} = await setup();
    const text = element.textContent ?? '';
    for (const label of ['Title:', 'Categories:', 'Put on frontpage:', 'Show title:', 'Public:', 'Preview:', 'Password protection:',
      'Name:', 'VAT identification number:', 'Phone:', 'Email:', 'Firstname:', 'Lastname:', 'Street:', 'Postcode:', 'City:',
      'Country:', 'Fax:', 'Choose your region:', 'Empty field means no password protection']) {
      expect(text).toContain(label);
    }
    expect(controls.title.value).toBe('Market');
    expect(controls.location.value).toEqual(['r1']);
    expect(controls.phone.value).toBe('');
  });

  it('shows the preview link under "/de-de/", or the example where the backend built none', async () => {
    const withLink = await setup();
    const link = withLink.element.querySelector<HTMLAnchorElement>('.preview-text a')!;
    expect(link.href).toBe('https://api.example/de-de/deutschland/berlin/markt');
    expect(link.target).toBe('_blank');
    TestBed.resetTestingModule();
    const without = await setup({...MARKET, attributes: {}});
    expect(without.element.querySelector('.preview-text a')).toBeNull();
    expect(without.element.textContent).toContain('https://api.example/de-de/countrySlug/regionSlug/billboardSlug');
  });

  it('a billboard read without attributes shows every contact field empty and sends them as empty texts', async () => {
    const {controls, save, updateBillboard} = await setup({_id: 'b1', title: {en_GB: 'Market'}});
    for (const field of ['name', 'vatid', 'phone', 'email', 'firstname', 'lastname', 'street', 'postcode', 'city', 'country', 'fax']) {
      expect(controls[field].value).toBe('');
    }
    expect(controls.selected.value).toBe(false);
    controls.location.setValue(['r1']);
    await save();
    expect(updateBillboard).toHaveBeenCalledWith('b1', {
      title: {en_GB: 'Market'},
      slug: {en_GB: 'market'},
      selected: false,
      show_title: undefined,
      public: undefined,
      preview: undefined,
      categories: [],
      'attributes.coordinates': undefined,
      'attributes.contact': {
        name: '', vatid: '', phone: '', email: '', firstname: '', lastname: '', street: '', postcode: '', city: '',
        country: '', location: ['r1'], fax: '',
      },
      'attributes.password': undefined,
    });
  });

  it('switching Public on while Preview is on switches Preview off, and the reverse; switching counts as a change', async () => {
    const {controls, toggles, fixture, component} = await setup();
    const [, , publicToggle, previewToggle] = toggles();
    publicToggle.click();
    await settle(fixture);
    expect(controls.public.value).toBe(true);
    expect(controls.preview.value).toBe(false);
    expect(component.form.dirty).toBe(true);
    previewToggle.click();
    await settle(fixture);
    expect(controls.preview.value).toBe(true);
    expect(controls.public.value).toBe(false);
  });

  it('an e-mail not like an address marks the field and Save sends nothing; an empty one is not marked', async () => {
    const {controls, save, updateBillboard} = await setup();
    controls.email.setValue('info(at)example');
    await save();
    expect(controls.email.invalid).toBe(true);
    expect(updateBillboard).not.toHaveBeenCalled();
    controls.email.setValue('');
    expect(controls.email.invalid).toBe(false);
  });

  it('an empty title shows "You must include a title." and Save sends nothing; so does no region', async () => {
    const {controls, save, updateBillboard, element} = await setup();
    controls.title.setValue('');
    await save();
    expect(element.textContent).toContain('You must include a title.');
    expect(updateBillboard).not.toHaveBeenCalled();
    controls.title.setValue('Market');
    controls.location.setValue([]);
    await save();
    expect(controls.location.invalid).toBe(true);
    expect(updateBillboard).not.toHaveBeenCalled();
  });

  it('saves the title with every language, the slug made from it and the address\'s coordinates', async () => {
    const {controls, save, updateBillboard, coordinates} = await setup();
    controls.title.setValue('Grüne Wiese');
    controls.country.setValue('AT');
    await save();
    expect(coordinates).toHaveBeenCalledWith('Hauptstraße 1', 'Berlin', 'AT');
    const [id, data] = updateBillboard.mock.lastCall!;
    expect(id).toBe('b1');
    expect(data['title']).toEqual({de_DE: 'Markt', en_GB: 'Grüne Wiese'});
    expect(data['slug']).toEqual({de_DE: 'markt', en_GB: 'gruene-wiese'});
    expect(data['attributes.coordinates']).toEqual({latitude: 52.5, longitude: 13.4});
    expect(data['attributes.password']).toBe('secret');
    expect(data['categories']).toEqual(['c1']);
    expect(data['selected']).toBe(true);
    expect(data['preview']).toBe(true);
    expect((data['attributes.contact'] as any).country).toBe('AT');
  });

  it('without a city the coordinates are sent as read, without a look-up', async () => {
    const {controls, save, updateBillboard, coordinates} = await setup();
    controls.city.setValue('');
    await save();
    expect(coordinates).not.toHaveBeenCalled();
    expect(updateBillboard.mock.lastCall![1]['attributes.coordinates']).toEqual({latitude: 1, longitude: 2});
  });

  it('an address the look-up finds nothing for sends no coordinates', async () => {
    const {save, updateBillboard, coordinates} = await setup();
    coordinates.mockResolvedValue(null);
    await save();
    expect(coordinates).toHaveBeenCalledWith('Hauptstraße 1', 'Berlin', 'DE');
    expect(updateBillboard.mock.lastCall![1]['attributes.coordinates']).toBeNull();
  });

  it('a failed look-up sends the coordinates as read', async () => {
    const {save, updateBillboard, coordinates} = await setup();
    coordinates.mockRejectedValue(new Error('offline'));
    await save();
    expect(coordinates).toHaveBeenCalled();
    expect(updateBillboard.mock.lastCall![1]['attributes.coordinates']).toEqual({latitude: 1, longitude: 2});
  });

  it('an accepted save reads the billboard again without a notice and counts as unchanged', async () => {
    const {controls, component, save, get, toast} = await setup();
    controls.phone.setValue('123');
    controls.phone.markAsDirty();
    await save();
    expect(get).toHaveBeenCalledTimes(2);
    expect(toast).not.toHaveBeenCalled();
    expect(component.form.dirty).toBe(false);
  });

  it('a refused save shows the error as an error and keeps the changes, still not saved', async () => {
    const {controls, component, save, get, toast, updateBillboard} = await setup();
    updateBillboard.mockResolvedValue({success: false, error: 'not_allowed'});
    controls.phone.setValue('123');
    controls.phone.markAsDirty();
    await save();
    expect(toast).toHaveBeenCalledWith('error', 'Error', 'not_allowed');
    expect(get).toHaveBeenCalledTimes(1);
    expect(controls.phone.value).toBe('123');
    expect(component.form.dirty).toBe(true);
  });

  it('a billboard that cannot be read shows the form empty and sets no breadcrumb', async () => {
    const {controls, crumb, element} = await setup(null);
    expect(element.querySelector('form')).not.toBeNull();
    expect(controls.title.value).toBe('');
    expect(crumb).not.toHaveBeenCalled();
  });
});
