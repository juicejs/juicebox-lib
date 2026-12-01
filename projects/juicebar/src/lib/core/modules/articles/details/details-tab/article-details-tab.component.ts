import {Component, computed, DestroyRef, inject, OnInit, signal, viewChild} from '@angular/core';
import {takeUntilDestroyed, toSignal} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {debounceTime, distinctUntilChanged, Subject} from 'rxjs';
import {
  ButtonComponent,
  CardComponent,
  DatepickerComponent,
  DateStruct,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  SlideToggleComponent,
  TimepickerComponent,
  TooltipDirective,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {ISearchTerm} from '../../../../shared/interfaces/ISearchTerm';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {ChannelService} from '../../../../shared/services/channel.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {HelperService, TimeFormat} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../../categories/categories.service';
import {Category} from '../../../categories/categories.types';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ArticleLedgerAsset as LedgerAsset} from '../../articles.types';
import {EntitiesService} from '../../../entities/entities.service';
import {ARTICLES_URL, articleIdOf, editingLanguage, keepLanguage, loadArticlesOptions} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article, ArticleTexts} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';

/** How many categories the choice offers before a search */
const CATEGORIES_PAGE_SIZE = 20;
/** The pause after typing before the categories are searched */
const SEARCH_DEBOUNCE_MS = 600;

/** The staff member's organisation, as far as the Stripe check reads it */
interface Organisation {
  _id?: string;
  attributes?: {account_id?: string};
}

/** A text kept per language, in one language; "" where it has none */
function textIn(texts: ArticleTexts | undefined, language: string): string {
  return texts && typeof texts === 'object' ? texts[language] ?? '' : '';
}

/**
 * The reasons a Carl Stahl article is not public, each language code of the channel replaced by the language's name
 * and "Missing translation for" by the dictionary's "Missing name translation"
 */
export function privacyReasons(reasons: string[], languages: Array<{code: string; name: string}>, missingTranslation: string): string[] {
  return reasons.map(reason => {
    let text = reason;
    for (const language of languages) text = text.split(language.code).join(language.name);
    return text.split('Missing translation for').join(missingTranslation);
  });
}

/**
 * The Details tab: the article's name, short description, delivery, categories, dates and switches in the editing
 * language, its type, channel, asset and, for Carl Stahl, its address on the web platform. Where the project checks
 * Stripe, an article with a price can't be made public while the organisation's Stripe account is not finished.
 * Saving stores the changes and loads the page again.
 */
@Component({
  selector: 'app-article-details-tab',
  templateUrl: './article-details-tab.component.html',
  styleUrl: './article-details-tab.component.scss',
  imports: [
    CardComponent,
    ReactiveFormsModule,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    SelectComponent,
    OptionComponent,
    DatepickerComponent,
    TimepickerComponent,
    SlideToggleComponent,
    TooltipDirective,
    ButtonComponent,
    PromiseButtonDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticleDetailsTabComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly categories = inject(CategoriesService);
  private readonly assets = inject(AssetsService);
  private readonly entities = inject(EntitiesService);
  private readonly configuration = inject(ConfigurationService);
  private readonly channels = inject(ChannelService);
  private readonly helper = inject(HelperService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly destroyRef = inject(DestroyRef);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  private readonly categorySelect = viewChild<SelectComponent>('categorySelect');

  /** The fields; leaving the tab after one was changed by hand asks first (unsavedChangesGuard) */
  readonly form = new FormGroup({
    name: new FormControl<string>('', Validators.required),
    type: new FormControl<string>({value: '', disabled: true}),
    shortDescription: new FormControl<string>(''),
    delivery: new FormControl<unknown>(null),
    categories: new FormControl<string[]>([]),
    startDate: new FormControl<DateStruct | null>(null),
    fromTime: new FormControl<TimeFormat | null>(null),
    endDate: new FormControl<DateStruct | null>(null),
    toTime: new FormControl<TimeFormat | null>(null),
    configurable: new FormControl<boolean>(false),
    mothermaterial: new FormControl<string>({value: '', disabled: true}),
    archived: new FormControl<boolean>(false),
    active: new FormControl<boolean>({value: false, disabled: true}),
    public: new FormControl<boolean>(false),
    CSpublic: new FormControl<boolean>(false),
    showPrice: new FormControl<boolean>(false),
  });

  protected readonly article = signal<Article | null>(null);
  protected readonly filterChannel = signal(false);
  protected readonly carlStahl = signal(false);
  private checkStripe = false;
  /** The editing language and the channel's languages, by their names */
  protected readonly language = signal('');
  protected readonly allowedLanguages = signal<Array<{code: string; name: string}>>([]);
  protected readonly categoryOptions = signal<Array<{id: string; name: string}>>([]);
  protected readonly assetName = signal('');
  protected readonly articleUrl = signal('');
  /** "Missing name translation - " and the language's name, for an article without a slug in the editing language */
  protected readonly missingTranslation = signal('');
  /** "Nonpublic reason:": the reasons joined by ", " */
  protected readonly privacyReason = signal('');
  /** The Stripe check is done: "Public" shows */
  protected readonly complete = signal(false);
  protected readonly savePromise = signal<Promise<void> | null>(null);

  protected readonly channel = computed<string | undefined>(() => this.article()?.attributes?.['channel']);
  /** An empty list of categories offers nothing to choose */
  protected readonly noCategories = computed(() => {
    const categories = this.article()?.categories;
    return Array.isArray(categories) && categories.length === 0;
  });
  protected readonly startDate = toSignal(this.form.controls.startDate.valueChanges, {initialValue: null});
  private readonly formStatus = toSignal(this.form.statusChanges, {initialValue: this.form.status});
  private readonly canUpdate = !!this.juicebox.hasPermission('articles:role#update');
  /** `update` access to the article's channel (always where channel access is not set), read when the article is read */
  private readonly channelUpdate = signal(false);
  /** Off without `articles:role#update`, without channel access to `update` (with `filterChannel`) and while an editable name is empty */
  protected readonly saveDisabled = computed(() => !this.canUpdate
    || (this.filterChannel() && !this.channelUpdate())
    || this.formStatus() === 'INVALID');

  private asset: LedgerAsset | null = null;
  private organisation: Organisation | undefined;
  private accountFinished = false;
  /** The article's own categories, offered before the others */
  private ownCategories: Category[] = [];
  private filter: ISearchTerm[] = [];
  private selectedCount = 0;
  private readonly categorySearch = new Subject<string>();
  /** Counts the readings of the categories, so a slower older answer can't replace a newer one */
  private categoriesRequest = 0;

  constructor() {
    this.categorySearch
      .pipe(distinctUntilChanged(), debounceTime(SEARCH_DEBOUNCE_MS), takeUntilDestroyed())
      .subscribe(term => void this.searchCategories(term));
  }

  async ngOnInit(): Promise<void> {
    const id = articleIdOf(this.route);
    const options = await loadArticlesOptions(this.configuration);
    this.filterChannel.set(!!options.filterChannel);
    this.carlStahl.set(!!options.CSconfig);
    this.checkStripe = !!options.checkStripe;
    if (!id) return;
    const result = await this.articles.get(id);
    if (!result?.success || !result.payload) return;
    const article = result.payload;
    this.ownCategories = await this.fetchArticleCategories(article);

    const {language, allowed} = await editingLanguage(this.channels, article, this.juicebox.getLanguage());
    const languages = allowed.map(code => ({code, name: String(this.i18n.transform(code))}));
    this.language.set(language);
    this.allowedLanguages.set(languages);
    const reasons = article.attributes?.['privacyReason'];
    this.privacyReason.set(this.carlStahl() && article.public === false && Array.isArray(reasons)
      ? privacyReasons(reasons, languages, this.i18n.transform('missing_translation')).join(', ')
      : '');

    await this.fetchCategories(article);

    const assetId = article.stocks?.[0]?.attributes?.['asset'];
    if (assetId) {
      this.asset = (await this.assets.get<LedgerAsset>(assetId))?.payload ?? null;
      const title = this.asset?.content?.['title'] as {value?: Record<string, string>} | undefined;
      this.assetName.set(title?.value?.[language] ?? '');
    }

    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.autoLanguage.transform(article.name) + ' - ' + this.i18n.transform('details'),
      link: ARTICLES_URL,
    });

    if (this.filterChannel()) {
      const url = await this.articles.getCSArticleUrl(article, language);
      this.articleUrl.set(url === 'missing_translation' ? '' : url);
      this.missingTranslation.set(url === 'missing_translation'
        ? this.i18n.transform('missing_translation') + ' - ' + this.i18n.transform(language)
        : '');
    }

    this.fillForm(article, language);
    this.article.set(article);
    this.channelUpdate.set(this.channels.isChannelAllowed(article?.attributes?.['channel'], 'update'));
    // Each time "Public" is switched on, the Stripe check
    this.form.controls.public.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(value => this.checkOrganisation(!!value));
    await this.checkStripeAccount();
  }

  /** Keeps the language chosen and loads the page again, without asking about changes not saved */
  protected changeLanguage(language: string): void {
    keepLanguage(language);
    this.reload();
  }

  protected onCategorySearch(term: string): void {
    this.categorySearch.next(term);
  }

  /** Choosing a category clears the search and reads the first categories again */
  protected onCategoriesChange(categories: string[] | null): void {
    const count = categories?.length ?? 0;
    const added = count > this.selectedCount;
    this.selectedCount = count;
    const article = this.article();
    if (!added || !article) return;
    this.categorySelect()?.close();
    this.filter = [];
    void this.fetchCategories(article);
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  /** Loads the page again */
  protected reload(): void {
    window.location.reload();
  }

  /** The article's changes in the editing language; with `filterChannel` its categories stay as they are */
  private async store(): Promise<void> {
    const article = this.article();
    if (!article) return;
    const data = this.form.getRawValue();
    const filterChannel = this.filterChannel();
    const attributes: Record<string, unknown> = filterChannel
      ? {mothermaterial: data.mothermaterial, configurable: data.configurable}
      : {delivery: data.delivery};
    attributes['startDate'] = this.toDate(data.startDate, data.fromTime);
    attributes['endDate'] = this.toDate(data.endDate, data.toTime);
    attributes['showPrice'] = data.showPrice;
    const changes: Record<string, unknown> = {
      name: data.name,
      slug: data.name ? this.juicebox.slugify(data.name) : '',
      archived: data.archived,
      public: this.carlStahl() ? data.CSpublic : data.public,
      ...(filterChannel ? {} : {categories: data.categories}),
      attributes,
      shortDescription: data.shortDescription ?? '',
    };

    const result = await this.articles.put(article._id, changes, this.language());
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.i18n.transform(result?.error));
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('article_updated'));
    if (this.checkStripe) {
      const organisation = await this.readOrganisation();
      if (!organisation?.attributes?.account_id && article.prices?.length && article.prices[0].net) {
        this.juicebox.showToast('warning', this.i18n.transform('attention'), this.i18n.transform('article_not_shown'));
      }
    }
    this.reload();
  }

  /** A day with its time in local time; a day without a time at 00:00; no day, no date */
  private toDate(date: DateStruct | null, time: TimeFormat | null): Date | null {
    return date ? this.helper.toDBDate({...date, ...(time ?? {})}) : null;
  }

  private fillForm(article: Article, language: string): void {
    const attributes = article.attributes ?? {};
    this.form.reset({
      name: textIn(article.name, language),
      type: article.type ? article.type : 'product',
      shortDescription: textIn(article.shortDescription, language),
      delivery: attributes['delivery'] ?? null,
      categories: article.categories ?? [],
      startDate: this.helper.dateForDatepicker(attributes['startDate']),
      fromTime: this.helper.timeForTimepicker(attributes['startDate']),
      endDate: this.helper.dateForDatepicker(attributes['endDate']),
      toTime: this.helper.timeForTimepicker(attributes['endDate']),
      configurable: !!attributes['configurable'],
      mothermaterial: attributes['mothermaterial'] ? attributes['mothermaterial'] : '',
      archived: !!article.archived,
      active: !!article.active,
      public: !!article.public,
      CSpublic: !!article.public,
      showPrice: !!attributes['showPrice'],
    });
    this.selectedCount = article.categories?.length ?? 0;
    const {name, CSpublic, categories} = this.form.controls;
    if (this.carlStahl()) name.disable();
    if (!article.active) CSpublic.disable();
    if (this.filterChannel()) categories.disable();
  }

  /** The article's own categories, one by one; one that can't be read is left out */
  private async fetchArticleCategories(article: Article): Promise<Category[]> {
    const categories: Category[] = [];
    for (const categoryId of article.categories ?? []) {
      const result = await this.categories.getCategory(categoryId);
      if (!result?.success || !result.payload) {
        console.error('Failed populating article categories');
        continue;
      }
      categories.push(result.payload);
    }
    return categories;
  }

  /**
   * The first categories by their name in the editing language (with `filterChannel` those of the article's channel),
   * and before them the article's own that are not among them
   */
  private async fetchCategories(article: Article): Promise<void> {
    if (this.filterChannel() && !this.filter.some(term => term.property === 'attributes.channel')) {
      this.filter.push({property: 'attributes.channel', fullText: false, language: false, term: article.attributes?.['channel']});
    }
    const request = ++this.categoriesRequest;
    const options = {sort: {prop: `name.${this.language()}`, dir: 'asc'}, filter: [...this.filter], skipMiddleware: true};
    const result = await this.categories.fetch([], 0, CATEGORIES_PAGE_SIZE, options);
    if (request !== this.categoriesRequest || !result?.success) return;
    const items = [...(result.payload?.items ?? [])];
    for (const category of this.ownCategories) {
      if (!items.some(item => item._id === category._id)) items.unshift(category);
    }
    this.categoryOptions.set(items.map(category => ({id: category._id, name: this.autoLanguage.transform(category.name)})));
  }

  /** Searches the categories' names in the editing language; an empty text drops the search */
  private async searchCategories(term: string): Promise<void> {
    const article = this.article();
    if (!article) return;
    const result = this.helper.prepareSearchTerm(this.filter, 'name', term, this.language());
    this.filter = result.filter;
    if (!result.resolved) await this.fetchCategories(article);
  }

  private readOrganisation(): Promise<Organisation | undefined> {
    const organisationId = this.juicebox.getUserOrganisationId();
    return organisationId ? this.juicebox.getOrganisation(organisationId) : Promise.resolve(undefined);
  }

  /** With `checkStripe`: the organisation, and whether its Stripe account's details are submitted */
  private async checkStripeAccount(): Promise<void> {
    if (this.checkStripe) {
      this.organisation = await this.readOrganisation();
      if (this.organisation?.attributes?.account_id) {
        const result = await this.entities.checkDetailsSubmitted(this.organisation._id as string);
        this.accountFinished = !!result?.payload?.detailsSubmitted;
      }
    }
    this.complete.set(true);
  }

  /**
   * Switched on, an article whose first price's net is not 0 (none counting as 0), or a voucher, is checked: without a
   * finished Stripe account it goes back to not public, as does a voucher whose asset has a minimum or a maximum price
   */
  private checkOrganisation(switchedOn: boolean): void {
    const article = this.article();
    if (!this.checkStripe || !switchedOn || !article) return;
    const net = article.prices?.[0]?.net ?? 0;
    if (net == 0 && article.type !== 'voucher') return;
    const canSell = !!this.organisation?.attributes?.account_id && this.accountFinished;
    if (canSell) return;
    const voucherPrice = article.type === 'voucher'
      && (this.asset?.content?.['min_price']?.value || this.asset?.content?.['max_price']?.value);
    if (net != 0 || voucherPrice) {
      this.juicebox.showToast('error', this.i18n.transform('attention'), this.i18n.transform('article_not_shown'));
      this.form.controls.public.setValue(false);
    }
  }
}
