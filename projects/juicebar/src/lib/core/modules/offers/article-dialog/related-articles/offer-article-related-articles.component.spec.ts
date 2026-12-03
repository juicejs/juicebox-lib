import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {chosenLabel, OfferArticleRelatedArticlesComponent, optionLabel} from './offer-article-related-articles.component';

const EVENT: Article = {_id: 'e1', type: 'event', name: {en_GB: 'Gala'}, attributes: {related_articles: ['abc', 'gone', 'other']}};
const ABC: Article = {_id: 'abc', type: 'event', name: {en_GB: 'ABC night'}, shortDescription: {en_GB: 'Friday'}};
const DE: Article = {_id: 'de', type: 'event', name: {de_DE: 'Abend'}};
const OTHER: Article = {_id: 'other', type: 'event', name: {en_GB: 'Elsewhere'}};

describe('OfferArticleRelatedArticlesComponent', () => {
  async function setup(saved: {success: boolean, error?: string} | null = {success: true}) {
    const shared = signal<Article | null>(EVENT);
    TestBed.configureTestingModule({
      imports: [OfferArticleRelatedArticlesComponent],
      providers: [...provideJuicebarTesting(), {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article: shared, offer: {_id: 'o1', name: 'Fair'}}}],
    });
    signInTestUser();
    const articles = TestBed.inject(ArticlesService);
    const known: Record<string, Article> = {abc: ABC, other: OTHER};
    vi.spyOn(articles, 'get').mockImplementation(async id => known[id] ? {success: true, payload: known[id]} : {success: false});
    const update = vi.spyOn(articles, 'updateAttributes').mockResolvedValue(saved as any);
    const offerArticles = vi.spyOn(TestBed.inject(OffersService), 'fetchArticles').mockResolvedValue([DE, ABC, EVENT]);
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as any);
    const fixture = TestBed.createComponent(OfferArticleRelatedArticlesComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const tab = fixture.debugElement.injector.get(ArticleDialogTab);
    const label = (key: string) => TestBed.runInInjectionContext(() => new OffersTranslationPipe()).transform(key);
    return {fixture, component: fixture.componentInstance as any, update, offerArticles, toast, tab, label};
  }

  it('labels an article by its name, in its first language where the admin\'s is missing, and its short description', () => {
    expect(optionLabel(ABC, 'en_GB')).toBe('ABC night Friday');
    expect(optionLabel(DE, 'en_GB')).toBe('Abend');
    expect(chosenLabel(ABC, 'en_GB')).toBe('ABC night  Friday');
    expect(chosenLabel(DE, 'en_GB')).toBe('Abend ');
  });

  it('shows the related articles found, in their order, and offers the offer\'s others, the article itself included', async () => {
    const {component, offerArticles} = await setup();
    expect(offerArticles).toHaveBeenCalledWith('o1', {});
    expect(component.chosen()).toEqual(['abc', 'other']);
    // Every article of the offer is an option (the select hides the chosen ones); a chosen one elsewhere comes last
    expect(component.options().map((option: any) => option.id)).toEqual(['de', 'abc', 'e1', 'other']);
    const chips = component.options().filter((option: any) => component.chosen().includes(option.id));
    expect(chips.map((option: any) => option.chosenLabel)).toEqual(['ABC night  Friday', 'Elsewhere ']);
  });

  it('narrows the offered articles to names containing the text typed, in any case', async () => {
    const {component} = await setup();
    component.typed('ABE');
    expect(component.options().map((option: any) => option.id)).toEqual(['de', 'abc', 'other']);
  });

  it('stores the chosen ids, without one that was not found, and shows "Related Articles Updated"', async () => {
    const {component, tab, update, toast, label} = await setup();
    component.choose(['abc', 'other', 'de']);
    await tab.save();
    expect(update).toHaveBeenCalledWith('e1', {related_articles: ['abc', 'other', 'de']});
    expect(toast).toHaveBeenCalledWith('success', label('success'), label('related_articles_updated'));
  });

  it('shows the backend\'s error titled "Error", and the title alone without an answer', async () => {
    const refused = await setup({success: false, error: 'nope'});
    await refused.tab.save();
    expect(refused.toast).toHaveBeenCalledWith('error', refused.label('error'), refused.label('nope'));
    TestBed.resetTestingModule();
    const unanswered = await setup(null);
    await unanswered.tab.save();
    expect(unanswered.toast).toHaveBeenCalledWith('error', unanswered.label('error'));
  });

  it('takes out one chosen article, or all of them with the field\'s ×', async () => {
    const {component} = await setup();
    component.choose(['other']);
    expect(component.chosen()).toEqual(['other']);
    component.choose(null);
    expect(component.chosen()).toEqual([]);
  });
});
