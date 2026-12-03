import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT} from '../article-dialog-tab';
import {OfferArticleAttributesComponent} from './offer-article-attributes.component';
import {ZohoService} from './zoho.service';

const FIELDS = [
  {key: 'article:appointment', name: 'Appointment', property: 'appointment', datatype: 'checkbox'},
  {key: 'article:personalisation', name: 'Personalisation', property: 'personalisation', datatype: 'checkbox'},
  {key: 'article:sap', name: 'SAP ID', property: 'sapId'},
  {key: 'article:color', name: {en_GB: 'Colour'}, property: 'color', internationalization: true},
];

describe('OfferArticleAttributesComponent', () => {
  async function setup(options: {strategy?: string, fields?: object[], checkZoho?: boolean, stocks?: boolean} = {}) {
    const article = signal<Article | null>({
      _id: 'a1',
      type: 'ticket',
      name: {en_GB: 'Summer Ticket'},
      stocks: options.stocks === false ? [] : [{strategy: 'ticketstock', attributes: {asset: 'asset-1'}}],
      attributes: {appointment: false, personalisation: false, color: {de_DE: 'Rot', en_GB: 'Red'}, startDate: '2026-12-01', other: 'kept'},
    });
    TestBed.configureTestingModule({
      imports: [OfferArticleAttributesComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article, offer: {_id: 'o1', name: 'Fest'}}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(AssetsService), 'get').mockResolvedValue({success: true, payload: {strategy: {key: options.strategy ?? 'tickets:seating'}} as never});
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getBySchema').mockResolvedValue({success: true, payload: options.fields ?? FIELDS});
    vi.spyOn(configuration, 'getByKey').mockResolvedValue({success: true, payload: {options: {checkZoho: !!options.checkZoho}}});
    const zoho = vi.spyOn(TestBed.inject(ZohoService), 'searchCrmProduct').mockResolvedValue({id: 'crm-1'});
    const update = vi.spyOn(TestBed.inject(OffersService), 'updateArticleAttributes').mockResolvedValue({success: true});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(OfferArticleAttributesComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const component = fixture.componentInstance as any;
    const label = (key: string) => String(TestBed.inject(OffersTranslationPipe).transform(key));
    const properties = () => component.shown().map((item: any) => item.field.property);
    return {fixture, element: fixture.nativeElement as HTMLElement, component, article, zoho, update, toast, crumb, label, properties};
  }

  it('leaves out the appointment unless the asset is sold by tickets:calendar, and leaves the offer\'s breadcrumb', async () => {
    const {properties, crumb} = await setup();
    expect(properties()).toEqual(['personalisation', 'sapId', 'color']);
    expect(crumb).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    expect((await setup({strategy: 'tickets:calendar'})).properties()).toContain('appointment');
  });

  it('an article without stocks shows its fields, without the appointment', async () => {
    const {properties} = await setup({stocks: false});
    expect(properties()).toEqual(['personalisation', 'sapId', 'color']);
  });

  it('labels a field the dictionary lacks with "@" and its name, a name per language in the admin\'s', async () => {
    const {element} = await setup();
    expect(element.textContent).toContain('@SAP ID:');
    expect(element.textContent).toContain('Colour:');
  });

  it('switching the appointment on switches personalisation on', async () => {
    const {component} = await setup({strategy: 'tickets:calendar'});
    const controls = component.form().controls;
    controls.appointment.setValue(true);
    component.onSwitch('appointment', true);
    expect(controls.personalisation.value).toBe(true);
    controls.personalisation.setValue(false);
    component.onSwitch('personalisation', false);
    expect(controls.appointment.value).toBe(false);
  });

  it('edits a text kept per language in the admin\'s language and saves it with the others', async () => {
    const {component, update, toast, label, article} = await setup();
    expect(component.form().controls.color.value).toBe('Red');
    component.form().controls.color.setValue('Blue');
    await component.save();
    expect(update).toHaveBeenCalledWith('a1', {personalisation: false, sapId: '', color: {de_DE: 'Rot', en_GB: 'Blue'}});
    expect(toast).toHaveBeenCalledWith('success', label('success'), label('article_attributes_updated'));
    // Merged into the dialog's article: its dates and other attributes stay for the other tabs
    expect(article()!.attributes).toEqual({
      appointment: false, personalisation: false, sapId: '', color: {de_DE: 'Rot', en_GB: 'Blue'}, startDate: '2026-12-01', other: 'kept',
    });
  });

  it('sends no zoho_sync that is not a configured field, with or without checkZoho', async () => {
    const {component, update} = await setup({checkZoho: true});
    await component.save();
    expect(update.mock.lastCall![1]).not.toHaveProperty('zoho_sync');
  });

  it('with checkZoho a configured zoho_sync field shows Zoho knows the article, can\'t be changed and is not sent', async () => {
    const fields = [...FIELDS, {key: 'article:zoho', name: 'Zoho Sync', property: 'zoho_sync', datatype: 'checkbox'}];
    const {component, update, zoho} = await setup({checkZoho: true, fields});
    expect(zoho).toHaveBeenCalledWith('a1');
    const control = component.form().controls.zoho_sync;
    expect(control.value).toBe(true);
    expect(control.disabled).toBe(true);
    await component.save();
    expect(update.mock.lastCall![1]).not.toHaveProperty('zoho_sync');
  });

  it('without checkZoho a zoho_sync field is like any other', async () => {
    const fields = [{key: 'article:zoho', name: 'Zoho Sync', property: 'zoho_sync', datatype: 'checkbox'}];
    const {component, update, zoho} = await setup({fields});
    expect(zoho).not.toHaveBeenCalled();
    await component.save();
    expect(update).toHaveBeenCalledWith('a1', {zoho_sync: ''});
  });
});
