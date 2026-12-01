import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleAttributeField, ArticleAttributesComponent} from './article-attributes.component';

const FIELDS: ArticleAttributeField[] = [
  {key: 'article:appointment', name: 'Appointment', property: 'appointment', datatype: 'checkbox'},
  {key: 'article:personalisation', name: 'Personalisation', property: 'personalisation', datatype: 'checkbox'},
  {key: 'article:sap', name: 'SAP ID', property: 'sap'},
  {key: 'article:colour', name: 'Colour', property: 'colour', internationalization: true},
  {key: 'article:slots', name: 'Slots', property: 'slots', datatype: 'number', model: 'group:tickets:calendar'},
];

describe('ArticleAttributesComponent', () => {
  async function setup(article: Partial<Article>, strategy = 'tickets:seating') {
    TestBed.configureTestingModule({
      imports: [ArticleAttributesComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const stored: Article = {_id: 'a1', type: 'product', name: {en_GB: 'Rope'}, stocks: [{strategy: 'x', attributes: {asset: 'asset1'}}], ...article};
    vi.spyOn(TestBed.inject(ArticlesService), 'get').mockResolvedValue({success: true, payload: stored});
    const updateAttributes = vi.spyOn(TestBed.inject(ArticlesService), 'updateAttributes').mockResolvedValue({success: true});
    const get = vi.spyOn(TestBed.inject(AssetsService), 'get')
      .mockResolvedValue({success: true, payload: {id: 'asset1', strategy: {key: strategy}}});
    vi.spyOn(TestBed.inject(ConfigurationService), 'getBySchema').mockResolvedValue({success: true, payload: FIELDS.map(field => ({...field}))});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(ArticleAttributesComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const save = async () => {
      element.querySelector<HTMLButtonElement>('.form-actions button')!.click();
      await settle(fixture);
    };
    return {fixture, element, component, updateAttributes, get, toast, save};
  }

  it('without a calendar ticket: no appointment and no group calendar field; a name the dictionary lacks as "@SAP ID:"', async () => {
    const {element} = await setup({attributes: {}});
    expect(element.textContent).not.toContain('Appointment');
    expect(element.textContent).not.toContain('@Slots');
    expect(element.textContent).toContain('@SAP ID:');
    expect(element.textContent).toContain('Personalisation:');
  });

  it('a calendar ticket shows the appointment field; switching it on switches personalisation on', async () => {
    const {element, component} = await setup({attributes: {}}, 'tickets:calendar');
    expect(element.textContent).toContain('Appointment:');
    const form = component.form();
    form.controls.appointment.setValue(true);
    component.onSwitch('appointment', true);
    expect(form.controls.personalisation.value).toBe(true);
    form.controls.personalisation.setValue(false);
    component.onSwitch('personalisation', false);
    expect(form.controls.appointment.value).toBe(false);
  });

  it('an article without stocks shows its fields, without the appointment field, and reads no asset', async () => {
    const {element, get} = await setup({stocks: [], attributes: {}});
    expect(get).not.toHaveBeenCalled();
    expect(element.textContent).not.toContain('Appointment');
    expect(element.textContent).toContain('@SAP ID:');
  });

  it('saves a field kept per language with its other languages, the admin\'s text replaced, and every kept field', async () => {
    const {component, fixture, save, updateAttributes, toast} = await setup({attributes: {colour: {de_DE: 'Rot', en_GB: 'Red'}, sap: '42'}});
    component.form().controls.colour.setValue('Blue');
    await settle(fixture);
    await save();
    expect(updateAttributes).toHaveBeenCalledWith('a1', {
      personalisation: '',
      sap: '42',
      colour: {de_DE: 'Rot', en_GB: 'Blue'},
      slots: '',
    });
    expect(toast).toHaveBeenCalledWith('success', 'Success', 'Attributes updated');
  });

  it('a group calendar ticket shows its own fields; a calendar ticket sends the stored value of one not shown', async () => {
    const {element, save, updateAttributes} = await setup({attributes: {slots: 4}}, 'tickets:calendar');
    expect(element.textContent).not.toContain('@Slots');
    await save();
    expect(updateAttributes.mock.lastCall![1]).toEqual(expect.objectContaining({slots: 4, appointment: ''}));
  });

  it('a training has every field off and keeps every text of its fields kept per language', async () => {
    const {element, save, updateAttributes} = await setup({type: 'training', attributes: {colour: {de_DE: 'Rot', en_GB: 'Red'}}});
    const inputs = Array.from(element.querySelectorAll<HTMLInputElement>('input'));
    expect(inputs.length).toBeGreaterThan(0);
    expect(inputs.every(input => input.disabled)).toBe(true);
    await save();
    expect(updateAttributes).toHaveBeenCalledWith('a1', {colour: {de_DE: 'Rot', en_GB: 'Red'}});
  });
});
