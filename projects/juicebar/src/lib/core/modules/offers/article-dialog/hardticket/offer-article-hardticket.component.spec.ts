import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {OfferArticleHardticketComponent} from './offer-article-hardticket.component';

const PRICED = {prices: [{net: 50, vat: 'v19'}]};

describe('OfferArticleHardticketComponent', () => {
  async function setup(article: Partial<Article>, saved: boolean | null = true) {
    const shared = signal<Article | null>({_id: 'a1', type: 'ticket', name: {en_GB: 'Concert'}, ...article});
    TestBed.configureTestingModule({
      imports: [OfferArticleHardticketComponent],
      providers: [...provideJuicebarTesting(), {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article: shared, offer: {_id: 'o1', name: 'Fair'}}}],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ConfigurationService), 'getBySchema').mockResolvedValue({success: true, payload: [{key: 'v19', value: 19}]});
    const update = vi.spyOn(TestBed.inject(OffersService), 'updateArticleAttributes')
      .mockResolvedValue(saved === null ? null as any : saved ? {success: true} : {success: false, error: 'nope'});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as any);
    const fixture = TestBed.createComponent(OfferArticleHardticketComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const field = (name: string) => element.querySelector<HTMLInputElement>(`input[formcontrolname="${name}"]`);
    const type = async (name: string, value: string) => {
      field(name)!.value = value;
      field(name)!.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    const toggle = async () => {
      element.querySelector<HTMLInputElement>('app-slide-toggle input')!.click();
      await settle(fixture);
    };
    const tab = fixture.debugElement.injector.get(ArticleDialogTab);
    const label = (key: string) => TestBed.runInInjectionContext(() => new OffersTranslationPipe()).transform(key);
    return {fixture, element, update, toast, field, type, toggle, tab, label};
  }

  it('shows the net fee and the gross worked out from it at the first price\'s rate', async () => {
    const {field} = await setup({...PRICED, attributes: {hardticket: true, shipping: 10}});
    expect(field('net')!.value).toBe('10');
    expect(field('gross')!.value).toBe('11.9');
  });

  it('works out the net fee from a gross one typed, and nothing from an emptied field', async () => {
    const {field, type} = await setup({...PRICED, attributes: {hardticket: true, shipping: 10}});
    await type('gross', '11.9');
    expect(field('net')!.value).toBe('10');
    await type('gross', '');
    expect(field('net')!.value).toBe('10');
  });

  it('turns the dialog\'s Save off while the switch is on and a fee is missing, also for an article opened so', async () => {
    const opened = await setup({...PRICED, attributes: {hardticket: true}});
    expect(opened.tab.saveDisabled!()).toBe(true);
    TestBed.resetTestingModule();
    const {tab, toggle, field} = await setup({...PRICED, attributes: {}});
    expect(field('gross')).toBeNull();
    expect(tab.saveDisabled!()).toBe(false);
    await toggle();
    expect(tab.saveDisabled!()).toBe(true);
    await toggle();
    expect(tab.saveDisabled!()).toBe(false);
  });

  it('shows the fee for an article whose VAT is not configured and works out nothing', async () => {
    const {field, type} = await setup({prices: [], attributes: {hardticket: true, shipping: 10}});
    expect(field('gross')!.value).toBe('');
    await type('net', '12');
    expect(field('gross')!.value).toBe('');
  });

  it('stores the switch and the net fee also with the switch off, and shows "Success"', async () => {
    const {toggle, tab, update, toast, label} = await setup({...PRICED, attributes: {hardticket: true, shipping: 5}});
    await toggle();
    await tab.save();
    expect(update).toHaveBeenCalledWith('a1', {hardticket: false, shipping: 5});
    expect(toast).toHaveBeenCalledWith('success', label('hardticket_saved'));
  });

  it('shows only the error when the save is refused or not answered', async () => {
    const refused = await setup({...PRICED, attributes: {}}, false);
    await refused.tab.save();
    expect(refused.toast.mock.calls).toEqual([['error', refused.label('error_while_saving_article_attributes')]]);
    TestBed.resetTestingModule();
    const unanswered = await setup({...PRICED, attributes: {}}, null);
    await unanswered.tab.save();
    expect(unanswered.toast.mock.calls).toEqual([['error', unanswered.label('error_while_saving_article_attributes')]]);
  });
});
