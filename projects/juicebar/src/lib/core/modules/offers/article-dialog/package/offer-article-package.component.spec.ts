import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {nameWithCode, OfferArticlePackageComponent} from './offer-article-package.component';

const SHIRT: Article = {_id: 'shirt', type: 'product', name: {en_GB: 'Shirt'}};
const CAP: Article = {_id: 'cap', type: 'product', name: {de_DE: 'Mütze'}};

describe('OfferArticlePackageComponent', () => {
  async function setup(held: string[]) {
    const shared = signal<Article | null>({_id: 'p1', type: 'package', name: {en_GB: 'Bundle'}, attributes: {articles: held}});
    TestBed.configureTestingModule({
      imports: [OfferArticlePackageComponent],
      providers: [...provideJuicebarTesting(), {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article: shared, offer: {_id: 'o1', name: 'Fair'}}}],
    });
    signInTestUser();
    const articles = TestBed.inject(ArticlesService);
    const known: Record<string, Article> = {shirt: SHIRT, cap: CAP};
    vi.spyOn(articles, 'get').mockImplementation(async id => known[id] ? {success: true, payload: known[id]} : {success: false});
    const fetch = vi.spyOn(articles, 'fetch').mockResolvedValue({success: true, payload: {items: [SHIRT, CAP], count: 2}});
    const update = vi.spyOn(TestBed.inject(OffersService), 'updateArticle').mockResolvedValue({success: true});
    const fixture = TestBed.createComponent(OfferArticlePackageComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const tab = fixture.debugElement.injector.get(ArticleDialogTab);
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, shared, fetch, update, tab};
  }

  it('offers names after their language code, the admin\'s language first', () => {
    expect(nameWithCode({en_GB: 'Shirt', de_DE: 'Hemd'}, 'en_GB')).toBe('[EN] Shirt');
    expect(nameWithCode({de_DE: 'Mütze'}, 'en_GB')).toBe('[DE] Mütze');
    expect(nameWithCode('Plain', 'en_GB')).toBe('Plain');
  });

  it('lists the package\'s articles by name, leaving out one that is not found, and searches the first 10', async () => {
    const {component, fetch} = await setup(['shirt', 'gone']);
    expect(component.rows().map((row: any) => row.shownName)).toEqual(['Shirt']);
    expect(fetch).toHaveBeenCalledWith(0, 10, {
      sort: {prop: 'created', dir: 'asc'},
      filter: [{property: 'name', fullText: true, language: 'en_GB', term: undefined}],
      filters: {archived: false, type: null},
    });
  });

  it('offers an article the package holds but does not let it be chosen', async () => {
    const {component} = await setup(['shirt']);
    expect(component.options()).toEqual([
      {id: 'shirt', label: '[EN] Shirt', disabled: true},
      {id: 'cap', label: '[DE] Mütze', disabled: false},
    ]);
  });

  it('adds the chosen article with only its id, lists it and searches again', async () => {
    const {fixture, component, update, fetch, shared} = await setup(['shirt']);
    component.choose('cap');
    component.add();
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('p1', {article: 'cap'});
    expect(component.rows().map((row: any) => row._id)).toEqual(['shirt', 'cap']);
    expect(component.chosen()).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(shared()!.attributes!['articles']).toEqual(['shirt', 'cap']);
  });

  it('takes an article out at once, letting it be chosen again', async () => {
    const {fixture, component, update} = await setup(['shirt', 'cap']);
    await settle(fixture);
    const shirt = component.rows().find((row: any) => row._id === 'shirt');
    await component.remove(shirt);
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('p1', {article: 'shirt', delete: true});
    expect(component.rows().map((row: any) => row._id)).toEqual(['cap']);
    expect(component.options().find((option: any) => option.id === 'shirt').disabled).toBe(false);
  });

  it('saves nothing on the dialog\'s Save', async () => {
    const {tab, update} = await setup(['shirt']);
    await tab.save();
    expect(update).not.toHaveBeenCalled();
  });
});
