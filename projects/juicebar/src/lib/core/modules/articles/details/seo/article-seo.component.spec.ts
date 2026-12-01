import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Result} from '../../../../shared/types/Result';
import {SELECTED_LANGUAGE_KEY} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleSeoComponent} from './article-seo.component';

const CHANNEL = 'carlstahl:channel:germany';

describe('ArticleSeoComponent', () => {
  async function setup(options: {
    article?: Partial<Article>;
    kept?: string;
    canUpdate?: boolean;
    platform?: boolean | 'error';
    saved?: Result;
  } = {}) {
    localStorage.removeItem(SELECTED_LANGUAGE_KEY);
    if (options.kept) localStorage.setItem(SELECTED_LANGUAGE_KEY, options.kept);
    TestBed.configureTestingModule({
      imports: [ArticleSeoComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({
      ...juicebox.getUser(),
      roles: [{role: 'seo:role', permissions: {read: true, update: options.canUpdate !== false}}],
    });
    const stored: Article = {
      _id: 'a1', type: 'product', name: {de_DE: 'Seil', en_GB: 'Rope'}, slug: {de_DE: 'seil'}, public: true,
      attributes: {channel: CHANNEL}, ...options.article,
    };
    const get = vi.spyOn(TestBed.inject(ArticlesService), 'get').mockResolvedValue({success: true, payload: stored});
    const updateSeo = vi.spyOn(TestBed.inject(ArticlesService), 'updateSeo')
      .mockResolvedValue(options.saved ?? {success: true} as Result);
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getByKey').mockImplementation(async (key: string) => {
      if (key === 'cs-web-platform') {
        if (options.platform === 'error') throw new Error('Http failure response: 500');
        return options.platform === false
          ? {success: false, error: 'not_found'}
          : {success: true, payload: {options: {url: 'https://shop.example', prefix: {article: {de_DE: 'artikel', fr_FR: 'article'}}}}};
      }
      return {success: true, payload: {options: {
        allowedChannelLocales: {[CHANNEL]: {allowedLocale: ['de_DE', 'fr_FR']}},
        allowedLanguageLocale: {DE: 'de_DE', FR: 'fr_FR'},
      }}};
    });
    vi.spyOn(configuration, 'getBySchema').mockResolvedValue({success: true, payload: [{options: {key: CHANNEL, countryCode: 'DE'}}]});
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as any);
    const fixture = TestBed.createComponent(ArticleSeoComponent);
    fixture.autoDetectChanges();
    await settle(fixture, 5);
    const element = fixture.nativeElement as HTMLElement;
    const field = (name: string) => element.querySelector<HTMLInputElement>(`[formcontrolname="${name}"]`)!;
    const type = async (name: string, value: string) => {
      field(name).value = value;
      field(name).dispatchEvent(new Event('input'));
      field(name).dispatchEvent(new Event('blur'));
      await settle(fixture);
    };
    const save = () => element.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const label = (key: string) => String(TestBed.inject(ArticlesTranslationPipe).transform(key));
    return {fixture, element, component: fixture.componentInstance as any, get, updateSeo, toast, field, type, save, label};
  }

  afterEach(() => localStorage.removeItem(SELECTED_LANGUAGE_KEY));

  it('opens in the channel\'s first language where the kept one is not allowed, and keeps that one', async () => {
    const {component} = await setup({kept: 'en_GB'});
    expect(component.languages()).toEqual(['de_DE', 'fr_FR']);
    expect(component.language()).toBe('de_DE');
    expect(localStorage.getItem(SELECTED_LANGUAGE_KEY)).toBe('de_DE');
  });

  it('fills the form in the language, with "nofollow, noindex" for an article that is not public and has none', async () => {
    const {field} = await setup({kept: 'de_DE', article: {
      public: false,
      attributes: {channel: CHANNEL, seo: {title: {de_DE: 'Seil'}, sitemap: {de_DE: true}, meta_robots: {fr_FR: 'index'}}},
    }});
    expect(field('title').value).toBe('Seil');
    expect(field('description').value).toBe('');
    expect(field('metaRobots').value).toBe('nofollow, noindex');
    expect(field('sitemap').checked).toBe(true);
  });

  it('shows the article\'s shop address after "Exclude from sitemaps url:"', async () => {
    const {element, label} = await setup({kept: 'de_DE'});
    expect(element.textContent).toContain(label('exclude'));
    expect(element.querySelector('.sitemap-url')!.textContent!.trim()).toBe('https://shop.example/de/de/shop/artikel/a1/seil');
  });

  it('shows "Missing name translation" for an article without a slug in the language', async () => {
    const {element, label} = await setup({kept: 'fr_FR'});
    expect(element.querySelector('.sitemap-url')!.textContent!.trim()).toBe(label('missing_translation'));
  });

  it('shows the form with no address where the project has no cs-web-platform configuration', async () => {
    const {element} = await setup({kept: 'de_DE', platform: false});
    expect(element.querySelector('form')).not.toBeNull();
    expect(element.querySelector('.sitemap-url')!.textContent!.trim()).toBe('');
  });

  it('shows the form with no address where the address can\'t be read', async () => {
    const {element} = await setup({kept: 'de_DE', platform: 'error'});
    expect(element.querySelector('form')).not.toBeNull();
    expect(element.querySelector('.sitemap-url')!.textContent!.trim()).toBe('');
  });

  it('another language fills the form with its values and drops changes not saved', async () => {
    const {component, field, type} = await setup({kept: 'de_DE', article: {
      attributes: {channel: CHANNEL, seo: {title: {de_DE: 'Seil', fr_FR: 'Corde'}}},
    }});
    await type('title', 'Changed');
    component.changeLanguage('fr_FR');
    expect(field('title').value).toBe('Corde');
    expect(component.form.dirty).toBe(false);
    expect(localStorage.getItem(SELECTED_LANGUAGE_KEY)).toBe('fr_FR');
  });

  it('sends nothing with Title empty, and shows "required" under it', async () => {
    const {fixture, element, save, updateSeo, label} = await setup({kept: 'de_DE', article: {
      attributes: {channel: CHANNEL, seo: {description: {de_DE: 'Strong'}, meta_robots: {de_DE: 'index'}}},
    }});
    save().click();
    await settle(fixture);
    expect(updateSeo).not.toHaveBeenCalled();
    expect(element.querySelectorAll('app-error')).toHaveLength(1);
    expect(element.querySelector('app-error')!.textContent!.trim()).toBe(label('required'));
  });

  it('has Save off, with the missing roles as its hint, without seo:role#update', async () => {
    const {save, component, label} = await setup({canUpdate: false});
    expect(save().disabled).toBe(true);
    expect(component.saveTooltip).toBe(label('missing_roles'));
  });

  it('sends the values of the language, an empty schema as null, and reads the article again once stored', async () => {
    const {type, field, save, updateSeo, get, toast, label} = await setup({kept: 'de_DE'});
    await type('title', 'Seil');
    await type('description', 'Ein Seil');
    await type('metaRobots', 'index, follow');
    field('sitemap').click();
    save().click();
    await Promise.resolve();
    expect(updateSeo).toHaveBeenCalledWith(expect.objectContaining({_id: 'a1'}), {
      title: 'Seil', description: 'Ein Seil', schema: null, sitemap: true, canonical: '', meta_robots: 'index, follow',
    }, 'de_DE');
    await Promise.resolve();
    await Promise.resolve();
    expect(toast).toHaveBeenCalledWith('success', label('success'), label('success_saving_seo'));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('tells a refusal naming a role as missing roles, and any other as failed, keeping what was typed', async () => {
    const refused = await setup({kept: 'de_DE', saved: {success: false, error: 'Missing SEO:ROLE#update'}});
    await refused.type('title', 'Seil');
    await refused.type('description', 'Ein Seil');
    await refused.type('metaRobots', 'index');
    refused.save().click();
    await settle(refused.fixture);
    expect(refused.toast).toHaveBeenCalledWith('warning', refused.label('warning'), refused.label('missing_roles'));
    expect(refused.field('title').value).toBe('Seil');

    TestBed.resetTestingModule();
    const invalid = await setup({kept: 'de_DE', saved: {success: false, error: 'user:invalid_data'}});
    await invalid.type('title', 'Seil');
    await invalid.type('description', 'Ein Seil');
    await invalid.type('metaRobots', 'index');
    invalid.save().click();
    await settle(invalid.fixture);
    expect(invalid.toast).toHaveBeenCalledWith('error', invalid.label('error'), invalid.label('failed_saving_seo'));
  });
});
