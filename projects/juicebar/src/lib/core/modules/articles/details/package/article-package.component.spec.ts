import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticlePackageComponent} from './article-package.component';

const ARTICLES: Record<string, Article> = {
  pkg: {_id: 'pkg', type: 'package', name: {en_GB: 'Family pack'}, public: true, archived: false, attributes: {articles: ['shirt', 'cap']}},
  shirt: {_id: 'shirt', type: 'product', name: {en_GB: 'Shirt'}},
  cap: {_id: 'cap', type: 'product', name: {en_GB: 'Cap'}},
  scarf: {_id: 'scarf', type: 'product', name: {en_GB: 'Scarf'}},
};

describe('ArticlePackageComponent', () => {
  async function setup() {
    TestBed.configureTestingModule({
      imports: [ArticlePackageComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'pkg'})}}}},
      ],
    });
    signInTestUser();
    const articles = TestBed.inject(ArticlesService);
    vi.spyOn(articles, 'get').mockImplementation(async (id: string) => ({success: true, payload: ARTICLES[id]}));
    const fetch = vi.spyOn(articles, 'fetch').mockResolvedValue({success: true, payload: {count: 3, items: [ARTICLES['shirt'], ARTICLES['cap'], ARTICLES['scarf']]}});
    const put = vi.spyOn(articles, 'put').mockResolvedValue({success: true});
    const fixture = TestBed.createComponent(ArticlePackageComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const disabled = () => component.options().filter((option: {disabled: boolean}) => option.disabled).map((option: {article: Article}) => option.article._id);
    const addButton = () => [...element.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent!.trim() === 'Add')!;
    return {fixture, element, component, fetch, put, disabled, addButton};
  }

  it('lists the package\'s articles by name and offers the oldest 10 not archived, those held unselectable', async () => {
    const {element, fetch, disabled} = await setup();
    expect(element.textContent).toContain('Shirt');
    expect(element.textContent).toContain('Cap');
    expect(fetch).toHaveBeenCalledWith(0, 10, {
      sort: {prop: 'created', dir: 'asc'},
      filter: [{property: 'name', fullText: true, language: 'en_GB', term: undefined}],
      filters: {archived: false, type: null},
    });
    expect(disabled()).toEqual(['shirt', 'cap']);
  });

  it('searches the names in the admin\'s language for the text typed', async () => {
    const {component, fetch} = await setup();
    component.typed('shirt');
    expect(fetch).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({
      filter: [{property: 'name', fullText: true, language: 'en_GB', term: 'shirt'}],
    }));
  });

  it('keeps "Add" off until an article is chosen, then adds it to the package with its flags', async () => {
    const {fixture, component, put, fetch, element, disabled, addButton} = await setup();
    expect(addButton().disabled).toBe(true);
    component.chosen.set('scarf');
    await settle(fixture);
    expect(addButton().disabled).toBe(false);
    addButton().click();
    await settle(fixture);
    expect(put).toHaveBeenCalledWith('pkg', {article: 'scarf', public: true, archived: false});
    expect(element.textContent).toContain('Scarf');
    expect(component.chosen()).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(disabled()).toEqual(['shirt', 'cap', 'scarf']);
  });

  it('takes an article out at once, asking nothing, and lets it be chosen again', async () => {
    const {fixture, component, put, disabled} = await setup();
    const cap = component.rows().find((row: Article) => row._id === 'cap');
    await component.remove(cap);
    await settle(fixture);
    expect(component.rows().map((row: Article) => row._id)).not.toContain('cap');
    expect(put).toHaveBeenCalledWith('pkg', {article: 'cap', delete: true, public: true, archived: false});
    expect(disabled()).toEqual(['shirt']);
  });
});
