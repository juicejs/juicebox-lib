import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT} from '../article-dialog-tab';
import {OfferArticleDetailsComponent} from './offer-article-details.component';

const RATES = [{key: 'vat:19', name: 'Standard', value: 19}, {key: 'vat:7', name: 'Reduced', value: 7}];

describe('OfferArticleDetailsComponent', () => {
  async function setup(changes: Partial<Article> = {}, checkStripe = false) {
    const article = signal<Article | null>({
      _id: 'a1',
      type: 'ticket',
      name: {en_GB: 'Summer Ticket', de_DE: 'Sommerticket'},
      shortDescription: {},
      prices: [{net: 10, vat: 'vat:19', currency: 'EUR'}],
      attributes: {projectId: 'P-1', startDate: new Date(2026, 11, 1, 10, 30).toISOString()},
      public: false,
      ...changes,
    });
    TestBed.configureTestingModule({
      imports: [OfferArticleDetailsComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article, offer: {_id: 'o1', name: 'Fest'}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({_id: 'u', organisation_id: 'org', roles: [], attributes: {}});
    vi.spyOn(juicebox, 'getOrganisation').mockResolvedValue({_id: 'org', attributes: {}});
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getBySchema').mockResolvedValue({success: true, payload: RATES});
    vi.spyOn(configuration, 'getByKey').mockResolvedValue({success: true, payload: {options: {checkStripe}}});
    const updateArticle = vi.spyOn(TestBed.inject(OffersService), 'updateArticle').mockResolvedValue({success: true});
    const get = vi.spyOn(TestBed.inject(ArticlesService), 'get').mockImplementation(async () => ({success: true, payload: article()!}));
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(OfferArticleDetailsComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const component = fixture.componentInstance as any;
    const label = (key: string) => String(TestBed.inject(OffersTranslationPipe).transform(key));
    return {fixture, element: fixture.nativeElement as HTMLElement, component, form: component.form, article, updateArticle, get, toast, label};
  }

  it('opens a net of 10 at a rate of 19 with a gross of 11.9', async () => {
    const {form} = await setup();
    expect(form.controls.gross.value).toBe(11.9);
  });

  it('works out the net from a gross typed and the gross from a net typed', async () => {
    const {component, form} = await setup();
    form.controls.gross.setValue(119);
    component.onGross('119');
    expect(form.controls.net.value).toBe(100);
    form.controls.net.setValue(100);
    component.onNet('100');
    expect(form.controls.gross.value).toBe(119);
  });

  it('with a net of 100, choosing a rate of 7 sets the gross to 107', async () => {
    const {component, form} = await setup({prices: [{net: 100, vat: 'vat:19'}]});
    form.controls.vat.setValue('vat:7');
    component.onVat('vat:7');
    expect(form.controls.gross.value).toBe(107);
  });

  it('shows the start in the browser\'s time zone', async () => {
    const {form} = await setup();
    expect(form.controls.startDate.value).toEqual({year: 2026, month: 12, day: 1});
    expect(form.controls.fromTime.value).toEqual(expect.objectContaining({hour: 10, minute: 30}));
  });

  it('saves a day without a time at midnight, keeps the other attributes and rounds the net to five decimals', async () => {
    const {component, form, updateArticle, toast, label, get} = await setup();
    form.patchValue({startDate: {year: 2026, month: 12, day: 1}, fromTime: null, net: 10.123456, name: 'Winter Ticket'});
    await component.save();
    expect(updateArticle).toHaveBeenCalledWith('a1', {
      shortDescription: {},
      prices: [{net: 10.12346, vat: 'vat:19', currency: 'EUR'}],
      name: {en_GB: 'Winter Ticket', de_DE: 'Sommerticket'},
      archived: false,
      public: false,
      attributes: {projectId: 'P-1', startDate: new Date(2026, 11, 1), endDate: null},
    });
    expect(toast).toHaveBeenCalledWith('success', label('success'), label('article_updated'));
    expect(get).toHaveBeenCalledWith('a1');
  });

  it('with Net empty sends nothing and asks for a net value', async () => {
    const {component, fixture, form, element, updateArticle, label} = await setup();
    form.controls.net.setValue(null);
    await component.save();
    await settle(fixture);
    expect(updateArticle).not.toHaveBeenCalled();
    expect(element.textContent).toContain(label('include_net'));
  });

  it('an article without attributes shows empty dates and "Public:"', async () => {
    const {form, element, label} = await setup({attributes: undefined});
    expect(form.controls.startDate.value).toBeNull();
    expect(element.textContent).toContain(label('public') + ':');
  });

  it('with checkStripe and no Stripe account, "Public" switched on goes back off with the error', async () => {
    vi.useFakeTimers({toFake: ['setTimeout']});
    try {
      const setupDone = setup({}, true);
      await vi.runAllTimersAsync();
      const {form, toast, label} = await setupDone;
      form.controls.public.setValue(true);
      expect(toast).toHaveBeenCalledWith('error', label('attention'), label('article_not_shown'));
      await vi.advanceTimersByTimeAsync(200);
      expect(form.controls.public.value).toBe(false);
      toast.mockClear();
      form.controls.public.setValue(false);
      expect(toast).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('without checkStripe "Public" stays on', async () => {
    const {form, toast} = await setup();
    form.controls.public.setValue(true);
    await new Promise(resolve => setTimeout(resolve, 250));
    expect(form.controls.public.value).toBe(true);
    expect(toast).not.toHaveBeenCalled();
  });

  it('what was typed goes onto the dialog\'s article when the tab is left', async () => {
    const {fixture, form, article} = await setup();
    form.controls.name.setValue('Winter Ticket');
    form.controls.name.markAsDirty();
    fixture.destroy();
    expect(article()!.name).toEqual({en_GB: 'Winter Ticket', de_DE: 'Sommerticket'});
    expect(article()!.prices).toEqual([{net: 10, vat: 'vat:19', currency: 'EUR'}]);
  });
});
