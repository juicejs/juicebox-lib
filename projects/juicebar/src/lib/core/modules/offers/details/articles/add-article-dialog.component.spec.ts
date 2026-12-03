import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ArticlesService} from '../../../articles/articles.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {AddArticleDialogComponent} from './add-article-dialog.component';

describe('AddArticleDialogComponent', () => {
  async function setup() {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddArticleDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {offer: {_id: 'o1', name: 'Fest', articles: ['in']}}},
      ],
    });
    signInTestUser();
    const fetch = vi.spyOn(TestBed.inject(ArticlesService), 'fetch').mockResolvedValue({success: true, payload: {count: 3, items: [
      {_id: 'in', type: 'product', name: {en_GB: 'Held'}},
      {_id: 'archived', type: 'product', name: {en_GB: 'Held archived'}},
      {_id: 'new', type: 'product', name: {de_DE: 'Neu'}},
      {_id: 'other', type: 'product', name: {en_GB: 'Other'}},
    ]}});
    const offers = TestBed.inject(OffersService);
    vi.spyOn(offers, 'fetchArticles').mockImplementation(async (_id: string, options: any) =>
      options?.filters?.archived ? [{_id: 'archived'}] : [{_id: 'in'}]);
    const addArticle = vi.spyOn(offers, 'addArticle').mockResolvedValue({success: false, error: 'error_adding_article'});
    const fixture = TestBed.createComponent(AddArticleDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const addButton = () => (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[1];
    return {fixture, component: fixture.componentInstance as any, fetch, addArticle, close, addButton};
  }

  it('offers the first 20 articles whose name in the admin\'s language holds the text, read again as it is typed', async () => {
    const {component, fetch} = await setup();
    expect(fetch).toHaveBeenCalledWith(0, 20, {filter: [{property: 'name', fullText: true, language: 'en_GB', term: ''}], filters: {}});
    await component.search('sum');
    expect(fetch).toHaveBeenLastCalledWith(0, 20, {filter: [{property: 'name', fullText: true, language: 'en_GB', term: 'sum'}], filters: {}});
  });

  it('an article the offer holds, archived or not, is shown but can\'t be chosen', async () => {
    const {component} = await setup();
    const options = component.options();
    expect(options.map((option: any) => [option.id, option.disabled])).toEqual([
      ['in', true], ['archived', true], ['new', false], ['other', false],
    ]);
    expect(options.find((option: any) => option.id === 'new').label).toBe('[DE] Neu');
  });

  it('"Add" is off until an article is chosen; it adds the chosen ones in order and closes', async () => {
    const {component, fixture, addButton, addArticle, close} = await setup();
    expect(addButton().disabled).toBe(true);
    component.chosen.setValue(['other', 'new']);
    await settle(fixture);
    expect(addButton().disabled).toBe(false);
    expect(component.options().map((option: any) => option.id)).not.toContain('other');
    addButton().click();
    await settle(fixture);
    expect(addArticle.mock.calls).toEqual([['o1', 'other'], ['o1', 'new']]);
    expect(close).toHaveBeenCalledWith(true);
  });
});
