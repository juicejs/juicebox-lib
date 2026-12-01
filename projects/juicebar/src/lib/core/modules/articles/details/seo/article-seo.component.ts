import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  ProgressSpinnerComponent,
  SelectComponent,
  TooltipDirective,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {ChannelService} from '../../../../shared/services/channel.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Result} from '../../../../shared/types/Result';
import {ARTICLES_URL, articleIdOf, editingLanguage, keepLanguage} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleSeo} from '../../articles.types';

/** What Carl Stahl's `updateSeo` takes for one language */
export interface SeoData {
  title: string;
  description: string;
  canonical: string;
  meta_robots: string;
  schema: string | null;
  sitemap: boolean;
}

/** What `getCSArticleUrl` answers for an article without a slug in the language */
const MISSING_TRANSLATION = 'missing_translation';

/**
 * Carl Stahl's SEO tab: the article's SEO values in one of the languages its channel allows, the article's shop
 * address for the sitemap box, and saving the values of that language with `updateSeo`. The spinner shows until the
 * article, its languages and its address are read.
 */
@Component({
  selector: 'app-article-seo',
  templateUrl: './article-seo.component.html',
  styleUrl: './article-seo.component.scss',
  imports: [
    CardComponent,
    ReactiveFormsModule,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ErrorComponent,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    TooltipDirective,
    ProgressSpinnerComponent,
    PromiseButtonDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticleSeoComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly channels = inject(ChannelService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);

  protected readonly article = signal<Article | null>(null);
  /** The languages the article's channel allows, and the one the form shows */
  protected readonly languages = signal<string[]>([]);
  protected readonly language = signal('');
  /** The article's shop address in the language ("" without the platform's configuration); null until read */
  protected readonly sitemapUrl = signal<string | null>(null);
  protected readonly loaded = computed(() => !!this.article() && this.sitemapUrl() !== null);
  protected readonly missingTranslation = computed(() => this.sitemapUrl() === MISSING_TRANSLATION);

  /** Kept on the component: leaving the tab with it changed asks first (unsavedChangesGuard) */
  protected readonly form = new FormGroup({
    title: new FormControl('', {nonNullable: true, validators: Validators.required}),
    description: new FormControl('', {nonNullable: true, validators: Validators.required}),
    canonical: new FormControl('', {nonNullable: true}),
    schema: new FormControl('', {nonNullable: true}),
    metaRobots: new FormControl('', {nonNullable: true, validators: Validators.required}),
    sitemap: new FormControl(false, {nonNullable: true}),
  });

  private readonly canUpdate = !!this.juicebox.hasPermission('seo:role#update');
  protected readonly saveTooltip = this.canUpdate ? '' : String(this.i18n.transform('missing_roles'));
  protected readonly saveDisabled = computed(() => !this.canUpdate || !this.language());
  protected readonly savePromise = signal<Promise<void> | null>(null);
  /** Counts the address requests, so a slower one for an earlier language can't replace a newer one */
  private addressRequest = 0;

  ngOnInit(): void {
    void this.load();
  }

  /** Another language: its values, dropping changes not saved, and the address in it */
  protected changeLanguage(language: string): void {
    const article = this.article();
    if (!article || language === this.language()) return;
    keepLanguage(language);
    this.language.set(language);
    this.fill(article, language);
    void this.readAddress(article, language);
  }

  /** With a required field empty nothing is sent; the empty fields show "required" */
  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.savePromise.set(this.send());
  }

  private async load(): Promise<void> {
    const id = articleIdOf(this.route);
    if (!id) return;
    const article = await this.read(id);
    if (!article) return;
    const {language, allowed} = await editingLanguage(this.channels, article, this.juicebox.getLanguage());
    this.languages.set(allowed);
    this.language.set(language);
    this.article.set(article);
    this.fill(article, language);
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: `${nameIn(article, language)} - ${this.i18n.transform('seo')}`,
      link: ARTICLES_URL,
    });
    await this.readAddress(article, language);
  }

  private async read(id: string): Promise<Article | null> {
    const result = await this.articles.get(id);
    return result?.success ? result.payload ?? null : null;
  }

  /** The article's address in the language; an address that can't be read is empty, so the form still shows */
  private async readAddress(article: Article, language: string): Promise<void> {
    const request = ++this.addressRequest;
    const url = await this.articles.getCSArticleUrl(article, language).catch(() => '');
    if (request === this.addressRequest) this.sitemapUrl.set(url);
  }

  /** The values of the language; Meta robots is "nofollow, noindex" for an article that is not public and has none */
  private fill(article: Article, language: string): void {
    const seo: ArticleSeo = article.attributes?.['seo'] ?? {};
    const metaRobots = seo.meta_robots?.[language];
    this.form.reset({
      title: seo.title?.[language] ?? '',
      description: seo.description?.[language] ?? '',
      canonical: seo.canonical?.[language] ?? '',
      metaRobots: metaRobots ? metaRobots : article.public === false ? 'nofollow, noindex' : '',
      schema: seo.schema?.[language] ?? '',
      sitemap: !!seo.sitemap?.[language],
    });
  }

  private async send(): Promise<void> {
    const article = this.article();
    const language = this.language();
    if (!article || !language) return;
    const value = this.form.getRawValue();
    const data: SeoData = {
      title: value.title,
      description: value.description,
      schema: value.schema ? value.schema : null,
      sitemap: !!value.sitemap,
      canonical: value.canonical ?? '',
      meta_robots: value.metaRobots,
    };

    let result: Result | false | null;
    try {
      result = await this.articles.updateSeo<SeoData>(article, data, language);
    } catch {
      result = null;
    }
    if (!result || !result.success) {
      this.showRefusal(result ? result.error : undefined);
      return;
    }

    this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('success_saving_seo'));
    // The stored values, read again
    const stored = await this.read(article._id);
    if (!stored) return;
    this.article.set(stored);
    this.fill(stored, this.language());
    await this.readAddress(stored, this.language());
  }

  /** A refusal naming a role is a missing role; anything else failed. The form keeps what was typed. */
  private showRefusal(error: string | undefined): void {
    if (/role/i.test(error ?? '')) {
      this.juicebox.showToast('warning', this.i18n.transform('warning'), this.i18n.transform('missing_roles'));
      return;
    }
    this.juicebox.showToast('error', this.i18n.transform('error'), this.i18n.transform('failed_saving_seo'));
  }
}

/** The article's name in a language */
function nameIn(article: Article, language: string): string {
  return typeof article.name === 'object' ? article.name?.[language] ?? '' : article.name ?? '';
}
