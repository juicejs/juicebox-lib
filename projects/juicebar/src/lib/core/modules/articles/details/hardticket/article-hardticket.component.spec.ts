import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleHardticketComponent} from './article-hardticket.component';

describe('ArticleHardticketComponent', () => {
  async function setup(article: Partial<Article>, saved = true) {
    TestBed.configureTestingModule({
      imports: [ArticleHardticketComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const articles = TestBed.inject(ArticlesService);
    vi.spyOn(articles, 'get').mockResolvedValue({success: true, payload: {_id: 'a1', type: 'ticket', name: {en_GB: 'Concert'}, ...article}});
    vi.spyOn(TestBed.inject(ConfigurationService), 'getBySchema').mockResolvedValue({success: true, payload: [{key: 'v19', value: 19}]});
    const update = vi.spyOn(articles, 'updateAttributes').mockResolvedValue(saved ? {success: true} : {success: false, error: 'nope'});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as any);
    const fixture = TestBed.createComponent(ArticleHardticketComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const field = (name: string) => element.querySelector<HTMLInputElement>(`input[formcontrolname="${name}"]`);
    const type = async (name: string, value: string) => {
      field(name)!.value = value;
      field(name)!.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    const save = () => [...element.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent!.trim() === 'Save')!;
    const toggle = async () => {
      element.querySelector<HTMLInputElement>('app-slide-toggle input')!.click();
      await settle(fixture);
    };
    return {fixture, element, update, toast, field, type, save, toggle};
  }

  const PRICED = {prices: [{net: 50, vat: 'v19'}]};

  it('shows the net fee and the gross worked out from it at the first price\'s rate', async () => {
    const {field} = await setup({...PRICED, attributes: {hardticket: true, shipping: 10}});
    expect(field('net')!.value).toBe('10');
    expect(field('gross')!.value).toBe('11.9');
  });

  it('works out the net fee from a gross one typed, and nothing from zero', async () => {
    const {field, type} = await setup({...PRICED, attributes: {hardticket: true, shipping: 10}});
    await type('gross', '23.8');
    expect(field('net')!.value).toBe('20');
    await type('gross', '0');
    expect(field('net')!.value).toBe('20');
  });

  it('requires both amounts while the switch is on, also for an article opened with it on', async () => {
    const opened = await setup({...PRICED, attributes: {hardticket: true}});
    expect(opened.save().disabled).toBe(true);
    TestBed.resetTestingModule();
    const {save, toggle, field} = await setup({...PRICED, attributes: {}});
    expect(field('gross')).toBeNull();
    expect(save().disabled).toBe(false);
    await toggle();
    expect(save().disabled).toBe(true);
  });

  it('shows the fee for an article without prices and works out nothing', async () => {
    const {field, type} = await setup({attributes: {hardticket: true, shipping: 10}});
    expect(field('gross')!.value).toBe('');
    await type('net', '12');
    expect(field('gross')!.value).toBe('');
  });

  it('stores the switch and the net fee also with the switch off, and shows "Success"', async () => {
    const {save, toggle, update, toast, fixture} = await setup({...PRICED, attributes: {hardticket: true, shipping: 5}});
    await toggle();
    save().click();
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('a1', {hardticket: false, shipping: 5});
    expect(toast).toHaveBeenCalledWith('success', 'Success');
  });

  it('shows only the error when the save is refused', async () => {
    const {save, toast, fixture} = await setup({...PRICED, attributes: {hardticket: true, shipping: 5}}, false);
    save().click();
    await settle(fixture);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('error', TestBed.inject(ArticlesTranslationPipe).transform('error_while_saving_article_attributes'), 'Error');
  });
});
