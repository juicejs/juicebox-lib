import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ChannelService} from '../../../../shared/services/channel.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../../categories/categories.service';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {EntitiesService} from '../../../entities/entities.service';
import {SELECTED_LANGUAGE_KEY} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article, ArticlesOptions} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleDetailsTabComponent, privacyReasons} from './article-details-tab.component';

const CHANNEL = 'carlstahl:channel:germany';

interface Setup {
  options?: ArticlesOptions;
  article?: Partial<Article>;
  kept?: string;
  canUpdate?: boolean;
  organisation?: {_id: string; attributes?: {account_id?: string}};
}

describe('privacyReasons', () => {
  it('names the channel\'s languages and the missing translation', () => {
    expect(privacyReasons(['Missing translation for de_DE'], [{code: 'de_DE', name: 'German'}], 'Missing name translation'))
      .toEqual(['Missing name translation German']);
  });
});

describe('ArticleDetailsTabComponent', () => {
  async function setup({options = {}, article = {}, kept, canUpdate = true, organisation}: Setup = {}) {
    localStorage.removeItem(SELECTED_LANGUAGE_KEY);
    if (kept) localStorage.setItem(SELECTED_LANGUAGE_KEY, kept);
    TestBed.configureTestingModule({
      imports: [ArticleDetailsTabComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({...juicebox.getUser(), organisation_id: 'org1',
      roles: canUpdate ? [{role: 'articles:role', permissions: {update: true}}] : []});
    const stored: Article = {
      _id: 'a1', type: 'product', name: {en_GB: 'Rope', de_DE: 'Seil'}, slug: {en_GB: 'rope'},
      shortDescription: {en_GB: 'Strong'}, categories: ['c1'], public: false, archived: false, active: true,
      prices: [{net: 10, vat: 'vat:19'}], stocks: [{strategy: 'x', attributes: {asset: 'asset1'}}],
      attributes: {delivery: 3},
      ...article,
    };
    const articles = TestBed.inject(ArticlesService);
    vi.spyOn(articles, 'get').mockResolvedValue({success: true, payload: stored});
    const put = vi.spyOn(articles, 'put').mockResolvedValue({success: true});
    vi.spyOn(TestBed.inject(ConfigurationService), 'getByKey').mockImplementation(async (key: string) => key === 'cs-web-platform'
      ? {success: true, payload: {options: {url: 'https://shop.example', prefix: {article: {de_DE: 'artikel', en_GB: 'article'}}}}}
      : {success: true, payload: {options}});
    const channels = TestBed.inject(ChannelService);
    vi.spyOn(channels, 'getAllowedLocalesFromChannel').mockResolvedValue(['de_DE', 'en_GB']);
    vi.spyOn(channels, 'getCode').mockResolvedValue('DE');
    vi.spyOn(channels, 'getLocaleAllowedLanguageMapping').mockResolvedValue({de_DE: 'de', en_GB: 'en'});
    const categories = TestBed.inject(CategoriesService);
    vi.spyOn(categories, 'getCategory').mockResolvedValue({success: true, payload: {_id: 'c1', name: {en_GB: 'Ropes'}}});
    const fetchCategories = vi.spyOn(categories, 'fetch').mockResolvedValue({success: true, payload: {count: 1, items: [{_id: 'c2', name: {en_GB: 'Chains'}}]}});
    const get = vi.spyOn(TestBed.inject(AssetsService), 'get')
      .mockResolvedValue({success: true, payload: {id: 'asset1', content: {title: {value: {en_GB: 'Rope ticket'}}}}});
    vi.spyOn(TestBed.inject(EntitiesService), 'checkDetailsSubmitted').mockResolvedValue({success: true, payload: {detailsSubmitted: true}});
    vi.spyOn(juicebox, 'getOrganisation').mockResolvedValue(organisation ?? {_id: 'org1', attributes: {}});
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(ArticleDetailsTabComponent);
    const component = fixture.componentInstance as any;
    const reload = vi.spyOn(component, 'reload').mockImplementation(() => undefined);
    fixture.autoDetectChanges();
    await settle(fixture, 6);
    const element = fixture.nativeElement as HTMLElement;
    const saveButton = () => element.querySelector<HTMLButtonElement>('.form-actions button')!;
    const save = async () => {
      saveButton().click();
      await settle(fixture, 4);
    };
    return {fixture, element, component, form: component.form, put, toast, reload, fetchCategories, get, saveButton, save};
  }

  it('an article whose list of categories is empty says it belongs to 0 categories', async () => {
    const {element} = await setup({article: {categories: []}});
    expect(element.textContent).toContain('This article belongs to 0 categories');
    expect(element.querySelector('app-select[formcontrolname="categories"]')).toBeNull();
  });

  it('offers the first 20 categories by name in the editing language, the article\'s own first', async () => {
    const {component, fetchCategories} = await setup();
    expect(fetchCategories).toHaveBeenCalledWith([], 0, 20, {sort: {prop: 'name.en_GB', dir: 'asc'}, filter: [], skipMiddleware: true});
    expect(component.categoryOptions()).toEqual([{id: 'c1', name: 'Ropes'}, {id: 'c2', name: 'Chains'}]);
  });

  it('without articles:role#update "Save" is off', async () => {
    const {saveButton} = await setup({canUpdate: false});
    expect(saveButton().disabled).toBe(true);
  });

  it('saves From with From time in local time, an emptied short description, and the slug', async () => {
    const {form, fixture, save, put, toast, reload} = await setup();
    form.patchValue({name: 'Grüße Rope', startDate: {year: 2026, month: 12, day: 1}, fromTime: {hour: 10, minute: 30, second: 0}, shortDescription: ''});
    await settle(fixture);
    await save();
    expect(put).toHaveBeenCalledWith('a1', {
      name: 'Grüße Rope',
      slug: 'gruesse-rope',
      archived: false,
      public: false,
      categories: ['c1'],
      attributes: {delivery: 3, startDate: new Date(2026, 11, 1, 10, 30), endDate: null, showPrice: false},
      shortDescription: '',
    }, 'en_GB');
    expect(toast).toHaveBeenCalledWith('success', 'Success', 'Article updated');
    expect(reload).toHaveBeenCalled();
  });

  it('with filterChannel: the categories can\'t be changed and stay as they are, "Active" shows', async () => {
    const {element, form, save, put, fetchCategories} = await setup({options: {filterChannel: true}, article: {attributes: {channel: CHANNEL}, slug: {de_DE: 'seil'}}});
    expect(form.controls.categories.disabled).toBe(true);
    expect(fetchCategories.mock.lastCall![3]).toEqual(expect.objectContaining({
      filter: [{property: 'attributes.channel', fullText: false, language: false, term: CHANNEL}],
    }));
    expect(element.textContent).toContain('Active');
    expect(element.textContent).not.toContain('Archived');
    await save();
    expect(put.mock.lastCall![1]).not.toHaveProperty('categories');
    expect(put.mock.lastCall![1]['attributes']).toEqual({mothermaterial: '', configurable: false, startDate: null, endDate: null, showPrice: false});
  });

  it('with filterChannel, edited in de_DE without a slug in it: "Missing name translation - German"', async () => {
    const {element} = await setup({options: {filterChannel: true}, kept: 'de_DE', article: {attributes: {channel: CHANNEL}}});
    expect(element.textContent).toContain('Missing name translation - German');
  });

  it('with filterChannel and a slug: the address on the web platform', async () => {
    const {element} = await setup({options: {filterChannel: true}, kept: 'de_DE', article: {attributes: {channel: CHANNEL}, slug: {de_DE: 'seil'}}});
    expect(element.querySelector('a.article-url')!.getAttribute('href')).toBe('https://shop.example/de/de/shop/artikel/a1/seil');
  });

  it('with CSconfig: the channel\'s languages; a kept en_GB opens in English, choosing German loads the page again', async () => {
    const {element, form, component, reload} = await setup({options: {CSconfig: true}, kept: 'en_GB', article: {attributes: {channel: CHANNEL}}});
    expect(element.textContent).toContain('Selected language');
    expect(form.controls.name.value).toBe('Rope');
    expect(form.controls.name.disabled).toBe(true);
    component.changeLanguage('de_DE');
    expect(localStorage.getItem(SELECTED_LANGUAGE_KEY)).toBe('de_DE');
    expect(reload).toHaveBeenCalled();
  });

  it('with CSconfig, switching the shown "Public" off saves the article as not public', async () => {
    const {form, fixture, save, put} = await setup({options: {CSconfig: true}, article: {public: true}});
    form.controls.CSpublic.setValue(false);
    await settle(fixture);
    await save();
    expect(put.mock.lastCall![1]['public']).toBe(false);
  });

  it('shows the asset\'s name, and none for an article without stocks', async () => {
    const withAsset = await setup();
    expect(withAsset.element.textContent).toContain('Asset name');
    TestBed.resetTestingModule();
    const without = await setup({article: {stocks: []}});
    expect(without.get).not.toHaveBeenCalled();
    expect(without.element.textContent).not.toContain('Asset name');
  });

  it('with checkStripe and no Stripe account: "Public" goes back off for a net of 10; switching it off checks nothing', async () => {
    const {form, toast, element} = await setup({options: {checkStripe: true}});
    expect(element.textContent).toContain('Public');
    form.controls.public.setValue(true);
    expect(form.controls.public.value).toBe(false);
    expect(toast).toHaveBeenCalledWith('error', '@attention', '@article_not_shown');
    toast.mockClear();
    form.controls.public.setValue(false);
    expect(toast).not.toHaveBeenCalled();
  });

  it('with checkStripe, an article without prices stays public', async () => {
    const {form, toast} = await setup({options: {checkStripe: true}, article: {prices: []}});
    form.controls.public.setValue(true);
    expect(form.controls.public.value).toBe(true);
    expect(toast).not.toHaveBeenCalled();
  });

  it('with checkStripe and a finished Stripe account, "Public" stays on', async () => {
    const {form} = await setup({options: {checkStripe: true}, organisation: {_id: 'org1', attributes: {account_id: 'acct_1'}}});
    form.controls.public.setValue(true);
    expect(form.controls.public.value).toBe(true);
  });
});
