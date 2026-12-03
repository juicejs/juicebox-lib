import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {OfferVehiclesComponent} from './offer-vehicles.component';

function vehicle(id: string): Article {
  return {_id: id, type: 'vehicle', name: {en_GB: 'Car ' + id}, shortDescription: {de_DE: 'Schnell'}} as Article;
}

describe('OfferVehiclesComponent', () => {
  // The labels this page added, until they are merged into the offers dictionary

  async function setup(content: Record<string, any> | undefined, {vehicles = ['v1', 'v2', 'v3'], saved = true, language = 'en_GB'} = {}) {
    TestBed.configureTestingModule({
      imports: [OfferVehiclesComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({_id: 'u1', firstname: 'Test', lastname: 'User', email: 'test@example.com', attributes: {},
      roles: [{role: 'offers:role', permissions: {updated: true}}]});
    juicebox.setLanguage(language);
    const offers = TestBed.inject(OffersService);
    vi.spyOn(offers, 'get').mockResolvedValue({_id: 'o1', name: {en_GB: 'Rally'}, attributes: {colour: 'red', vehicles_content: content}} as Offer);
    const updateOffer = vi.spyOn(offers, 'updateOffer').mockResolvedValue({success: saved});
    const all = vehicles.map(vehicle);
    const fetch = vi.spyOn(TestBed.inject(ArticlesService), 'fetch').mockImplementation(async (page: number, pageSize: number) =>
      ({success: true, payload: {items: all.slice(page * pageSize, (page + 1) * pageSize), count: all.length}}));
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(OfferVehiclesComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const lists = () => Array.from(element.querySelectorAll('.pick-list')).map(list =>
      Array.from(list.querySelectorAll('.pick-label')).map(label => label.textContent!.trim()));
    const saveButton = () => element.querySelector<HTMLButtonElement>('.form-actions button')!;
    return {fixture, element, component, updateOffer, fetch, toast, lists, saveButton};
  }

  afterEach(() => localStorage.removeItem('language'));

  it('reads all vehicle articles not archived, the earliest first, and shows the chosen ones on the right in their order', async () => {
    const {fetch, lists} = await setup({title: {en_GB: 'T'}, headline: {en_GB: 'H'}, subline: {en_GB: 'S'}, selected_vehicles: ['v3', 'v1', 'gone']});
    expect(fetch).toHaveBeenCalledWith(0, 100, {sort: {prop: 'created', dir: 'asc'}, filter: null, filters: {archived: false, type: 'vehicle'}});
    expect(lists()).toEqual([['Car v2'], ['Car v3', 'Car v1']]);
  });

  it('with 120 vehicle articles, all are offered', async () => {
    const {lists, fetch} = await setup(undefined, {vehicles: Array.from({length: 120}, (_, index) => 'v' + index)});
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(lists()[0].length).toBe(120);
  });

  it('"Save" is off while a text is empty', async () => {
    const {saveButton} = await setup({title: {en_GB: 'T'}, headline: {en_GB: 'H'}});
    expect(saveButton().disabled).toBe(true);
  });

  it('"Select all" moves every vehicle of the left list to the end of the right one', async () => {
    const {element, fixture, lists} = await setup({selected_vehicles: ['v2']});
    element.querySelector<HTMLButtonElement>('.pick-controls button')!.click();
    await settle(fixture);
    expect(lists()).toEqual([[], ['Car v2', 'Car v1', 'Car v3']]);
  });

  it('saves the texts in the admin\'s language, keeping the others, and the chosen vehicles in their order', async () => {
    const {component, fixture, saveButton, updateOffer, toast} = await setup(
      {title: {en_GB: 'Cars'}, headline: {de_DE: 'K'}, subline: {de_DE: 'U'}, extra: 1, selected_vehicles: ['v2', 'v1']},
      {language: 'de_DE'});
    component.form.controls.title.setValue('Autos');
    await settle(fixture);
    saveButton().click();
    await settle(fixture);
    expect(updateOffer).toHaveBeenCalledExactlyOnceWith('o1', {attributes: {colour: 'red', vehicles_content: {
      title: {en_GB: 'Cars', de_DE: 'Autos'}, headline: {de_DE: 'K'}, subline: {de_DE: 'U'}, extra: 1, selected_vehicles: ['v2', 'v1'],
    }}});
    expect(toast).toHaveBeenCalledExactlyOnceWith('success', 'Vehicles saved successfully!');
  });

  it('a save the backend refuses shows only "Vehicles not saved!"', async () => {
    const {saveButton, fixture, toast} = await setup({title: {en_GB: 'T'}, headline: {en_GB: 'H'}, subline: {en_GB: 'S'}}, {saved: false});
    saveButton().click();
    await settle(fixture);
    expect(toast).toHaveBeenCalledExactlyOnceWith('error', 'Vehicles not saved!');
  });
});
