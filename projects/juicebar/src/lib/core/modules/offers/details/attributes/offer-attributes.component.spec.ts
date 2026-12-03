import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {OfferEditorImageService} from '../content/offer-editor-image.service';
import {OfferAttributesComponent} from './offer-attributes.component';
import {OfferAttributeField} from './offer-attributes.types';

const FIELDS: OfferAttributeField[] = [
  {key: 'a1', name: 'Dress code', property: 'dresscode', datatype: 'text'},
  {key: 'a2', name: {de_DE: 'Kleidung'}, property: 'clothing', datatype: 'checkbox'},
  {key: 'a3', name: 'Notes', property: 'notes', datatype: 'textarea'},
  {key: 'a4', name: 'Colour', property: 'colour', datatype: 'text', internationalization: true},
  {key: 'a5', name: 'Opening', property: 'opening', datatype: 'date'},
  {key: 'a6', name: 'Category', property: 'category', datatype: 'dropdown', items: ['A', 'B']},
  {key: 'a7', name: 'Level', property: 'level', datatype: 'dropdown', items: ['easy', 'hard']},
  {key: 'a8', name: 'Program', property: 'program', datatype: 'html'},
];

describe('OfferAttributesComponent', () => {
  async function setup({attributes, fields = FIELDS, configured = true}: {attributes?: Record<string, unknown>; fields?: OfferAttributeField[]; configured?: boolean} = {}) {
    TestBed.configureTestingModule({
      imports: [OfferAttributesComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    const offers = TestBed.inject(OffersService);
    vi.spyOn(offers, 'get').mockResolvedValue({
      _id: 'o1', name: {en_GB: 'Summer fest'},
      attributes: attributes === undefined
        ? {dresscode: 'smart', colour: {de_DE: 'Rot', en_GB: 'Red'}, category: 'B', level: 'hard', program: '<p>Day 1</p>', other: 'kept'}
        : attributes,
    });
    const updateAttributes = vi.spyOn(offers, 'updateAttributes').mockResolvedValue({success: true});
    vi.spyOn(TestBed.inject(ConfigurationService), 'getBySchema')
      .mockResolvedValue(configured ? {success: true, payload: fields} : {success: false});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(OfferAttributesComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const component = fixture.componentInstance as any;
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => TestBed.inject(OffersTranslationPipe).transform(key);
    const save = async () => {
      element.querySelector<HTMLButtonElement>('.form-actions button')!.click();
      await settle(fixture);
    };
    return {fixture, component, element, updateAttributes, toast, crumb, label, save};
  }

  it('labels each field by its name as it stands, a name kept per language in its first language, followed by ":"', async () => {
    const {element} = await setup();
    const text = element.textContent!;
    expect(text).toContain('Dress code:');
    expect(text).toContain('Kleidung:');
    expect(element.querySelector<HTMLInputElement>('.attribute-group input[type="text"]')!.value).toBe('smart');
  });

  it('shows the switches first, then the other fields, the editors last; another datatype its label alone', async () => {
    const {component, element} = await setup();
    expect(component.switches().map((item: any) => item.field.property)).toEqual(['clothing']);
    expect(component.inputs().map((item: any) => item.field.property)).toEqual(['dresscode', 'notes', 'colour', 'opening', 'category', 'level']);
    expect(component.editors().map((item: any) => item.field.property)).toEqual(['program']);
    const groups = element.querySelectorAll('.attribute-group');
    expect(groups[0].querySelector('app-slide-toggle')).not.toBeNull();
    const notes = element.querySelector('.label-only')!;
    expect(notes.textContent).toContain('Notes:');
    expect(notes.querySelector('input, app-select, app-datepicker, app-timepicker')).toBeNull();
  });

  it('saves a text kept per language with the others kept, a date at 00:00 local time and each dropdown its own choice', async () => {
    const {component, fixture, save, updateAttributes, toast, label} = await setup();
    const form = component.form();
    form.patchValue({colour: 'Blue', opening: {year: 2026, month: 12, day: 24}, level: 'easy'});
    await settle(fixture);
    await save();
    expect(updateAttributes).toHaveBeenCalledWith('o1', {
      dresscode: 'smart',
      clothing: '',
      notes: '',
      colour: {de_DE: 'Rot', en_GB: 'Blue'},
      opening: new Date(2026, 11, 24),
      category: 'B',
      level: 'easy',
      program: '<p>Day 1</p>',
    });
    expect(toast).toHaveBeenCalledWith('success', label('success'), label('attributes_updated'));
    expect(form.dirty).toBe(false);
  });

  it('an offer without attributes shows the fields empty and saves them', async () => {
    const {component, save, updateAttributes} = await setup({attributes: {}});
    expect(component.form().getRawValue()['dresscode']).toBe('');
    await save();
    expect(updateAttributes.mock.lastCall![1]).toEqual(expect.objectContaining({dresscode: '', colour: {en_GB: ''}, opening: null}));
  });

  it('a refusal shows the backend\'s error titled "Error"; the changes still count as not saved', async () => {
    const {component, save, updateAttributes, toast, label} = await setup();
    updateAttributes.mockResolvedValue({success: false, error: 'Missing data'});
    component.form().markAsDirty();
    await save();
    expect(toast).toHaveBeenCalledWith('error', label('error'), label('Missing data'));
    expect(component.form().dirty).toBe(true);
  });

  it('without the configurations shows only "Save"', async () => {
    const {element} = await setup({configured: false});
    expect(element.querySelectorAll('.attribute-group').length).toBe(0);
    expect(element.querySelector('.form-actions button')).not.toBeNull();
  });

  it('"Save" is on without offers:role#update; the breadcrumb leads to the offers', async () => {
    const {element, crumb} = await setup();
    expect(element.querySelector<HTMLButtonElement>('.form-actions button')!.disabled).toBe(false);
    expect(crumb).toHaveBeenCalledWith({location: 'Offer', subject: 'Summer fest', link: '/main/offers'});
  });

  it('an html field\'s images go to the offer\'s editor image route', async () => {
    const {component} = await setup();
    const upload = vi.spyOn(TestBed.inject(OfferEditorImageService), 'uploadImage').mockReturnValue(of());
    const file = new File(['x'], 'photo.png', {type: 'image/png'});
    component.editorConfig.upload(file);
    expect(upload).toHaveBeenCalledWith(file, 'o1');
  });
});
