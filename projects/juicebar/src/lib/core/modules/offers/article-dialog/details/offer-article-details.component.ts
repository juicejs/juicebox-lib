import {Component, computed, DestroyRef, forwardRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed, toSignal} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {
  DatepickerComponent,
  DateStruct,
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  SlideToggleComponent,
  TimepickerComponent,
} from '../../../../../ui-components';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {HelperService, TimeFormat} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {grossOf, loadArticlesOptions, loadVatRates, netOf, vatValueOf} from '../../../articles/articles-shared';
import {ArticlesService} from '../../../articles/articles.service';
import {Article, ArticleLedgerAsset, ArticlePrice, ArticleTexts, VatRate} from '../../../articles/articles.types';
import {currencies} from '../../../articles/currencies';
import {ArticlesTranslationPipe} from '../../../articles/i18n/articles.translation';
import {EntitiesService} from '../../../entities/entities.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {textInLanguage} from '../../offers-shared';

/** The staff member's organisation, as far as the Stripe check reads it */
interface Organisation {
  _id?: string;
  attributes?: {account_id?: string};
}

/** How long before "Public" is switched back, as the old tab waited */
const UNPUBLISH_DELAY_MS = 200;

/** The texts with the one in `language` replaced; a text is added only where it is not empty */
export function withText(texts: ArticleTexts | undefined, language: string, text: string | null): Record<string, string> {
  const kept = texts && typeof texts === 'object' ? {...texts} : {};
  if (text || language in kept) kept[language] = text ?? '';
  return kept;
}

/**
 * The Details tab of "Edit article": the name and short description in the admin's language, the first price as
 * gross, VAT, net and currency, the start and end with their times, Archived and Public. The dialog's "Save" stores
 * it through the offers service; then the tab reads the article again for itself. What is typed stays for the other
 * tabs when another tab is opened.
 */
@Component({
  selector: 'app-offer-article-details',
  templateUrl: './offer-article-details.component.html',
  styleUrl: './offer-article-details.component.scss',
  imports: [
    ReactiveFormsModule,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ErrorComponent,
    SelectComponent,
    OptionComponent,
    DatepickerComponent,
    TimepickerComponent,
    SlideToggleComponent,
    OffersTranslationPipe,
  ],
  providers: [
    OffersTranslationPipe,
    ArticlesTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleDetailsComponent)},
  ],
})
export class OfferArticleDetailsComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly offers = inject(OffersService);
  private readonly articles = inject(ArticlesService);
  private readonly assets = inject(AssetsService);
  private readonly entities = inject(EntitiesService);
  private readonly configuration = inject(ConfigurationService);
  private readonly helper = inject(HelperService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  /** The backend's errors are the articles module's labels */
  private readonly articlesI18n = inject(ArticlesTranslationPipe);
  private readonly destroyRef = inject(DestroyRef);
  private readonly language = this.juicebox.getLanguage();

  protected readonly form = new FormGroup({
    name: new FormControl<string>('', {nonNullable: true}),
    shortDescription: new FormControl<string>('', {nonNullable: true}),
    gross: new FormControl<number | null>(0),
    vat: new FormControl<string | null>(null),
    net: new FormControl<number | null>(0),
    currency: new FormControl<string | null>(null),
    startDate: new FormControl<DateStruct | null>(null),
    fromTime: new FormControl<TimeFormat | null>(null),
    endDate: new FormControl<DateStruct | null>(null),
    toTime: new FormControl<TimeFormat | null>(null),
    archived: new FormControl<boolean>(false, {nonNullable: true}),
    public: new FormControl<boolean>(false, {nonNullable: true}),
  });

  /** The article as the tab holds it: the dialog's, then what it read back after a save */
  private readonly article = signal<Article | null>(null);
  private readonly rates = signal<VatRate[]>([]);
  protected readonly vatSearch = signal('');
  /** The rates whose name holds what is typed */
  protected readonly vatOptions = computed(() => {
    const typed = this.vatSearch().toLowerCase();
    return this.rates().filter(rate => !typed || String(rate.name ?? '').toLowerCase().includes(typed));
  });
  protected readonly currencySearch = signal('');
  /** The currencies whose code holds what is typed */
  protected readonly currencyOptions = computed(() => {
    const typed = this.currencySearch().toLowerCase();
    return typed ? currencies.filter(currency => currency.iso.toLowerCase().includes(typed)) : currencies;
  });
  protected readonly startDate = toSignal(this.form.controls.startDate.valueChanges, {initialValue: null});
  private readonly net = toSignal(this.form.controls.net.valueChanges, {initialValue: this.form.controls.net.value});
  /** "Save" was asked with Net empty */
  private readonly saveTried = signal(false);
  protected readonly netMissing = computed(() => this.saveTried() && (this.net() == null || String(this.net()) === ''));
  /** The configuration and, with `checkStripe`, the Stripe account are read: "Public" shows */
  protected readonly complete = signal(false);

  private checkStripe = false;
  private asset: ArticleLedgerAsset | null = null;
  private organisation: Organisation | undefined;
  private accountFinished = false;

  constructor() {
    // What is typed stays on the dialog's article for the other tabs
    this.destroyRef.onDestroy(() => this.keepTyped());
  }

  async ngOnInit(): Promise<void> {
    const article = this.context.article();
    if (!article) return;
    this.article.set(article);
    this.fill(article);
    this.form.controls.public.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(value => this.checkOrganisation(!!value));
    await Promise.all([this.readRates(), this.readStripeAccount(article)]);
  }

  /**
   * The dialog's "Save": the name and short description in every language they hold, the admin's as typed; the prices,
   * the first one's net rounded to five decimals and no gross; Archived, Public and the attributes with the dates. With
   * Net empty nothing is sent. Then the article is read again for the tab.
   */
  async save(): Promise<void> {
    const article = this.article();
    if (!article) return;
    const value = this.form.getRawValue();
    if (value.net == null || String(value.net) === '') {
      this.saveTried.set(true);
      return;
    }
    const net = parseFloat(Number(value.net).toFixed(5));
    this.form.controls.net.setValue(net, {emitEvent: false});
    const properties = {
      shortDescription: withText(article.shortDescription, this.language, value.shortDescription),
      prices: this.pricesOf(article, net),
      name: withText(article.name, this.language, value.name),
      archived: value.archived,
      public: value.public,
      attributes: {
        ...(article.attributes ?? {}),
        startDate: this.dateOf(value.startDate, value.fromTime),
        endDate: this.dateOf(value.endDate, value.toTime),
      },
    };
    const result = await this.offers.updateArticle(article._id, properties).catch(() => null);
    if (result?.success) {
      this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('article_updated'));
    } else {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.articlesI18n.transform(result?.error));
    }
    const reread = await this.articles.get(article._id).catch(() => null);
    if (reread?.success && reread.payload) this.keep(reread.payload);
  }

  /** Typing a gross works out the net with the price's rate */
  protected onGross(text: string): void {
    const rate = vatValueOf(this.rates(), this.form.controls.vat.value);
    if (text && rate != null) this.form.controls.net.setValue(netOf(Number(text), rate));
  }

  /** Typing a net works out the gross with the price's rate */
  protected onNet(text: string): void {
    const rate = vatValueOf(this.rates(), this.form.controls.vat.value);
    if (text && rate != null) this.form.controls.gross.setValue(grossOf(Number(text), rate));
  }

  /** A rate works out the gross from the net, or where there is no net the net from the gross; cleared, nothing */
  protected onVat(key: string | null): void {
    const rate = key == null ? undefined : vatValueOf(this.rates(), key);
    if (rate == null) return;
    const {net, gross} = this.form.controls;
    if (net.value) gross.setValue(grossOf(net.value, rate));
    else if (gross.value) net.setValue(netOf(gross.value, rate));
  }

  private fill(article: Article): void {
    const price = article.prices?.[0];
    const attributes = article.attributes ?? {};
    this.form.reset({
      name: textInLanguage(article.name, this.language),
      shortDescription: textInLanguage(article.shortDescription, this.language),
      gross: 0,
      vat: price?.vat ?? null,
      net: price ? price.net : 0,
      currency: price?.currency ?? null,
      startDate: this.helper.dateForDatepicker(attributes['startDate']),
      fromTime: this.helper.timeForTimepicker(attributes['startDate']),
      endDate: this.helper.dateForDatepicker(attributes['endDate']),
      toTime: this.helper.timeForTimepicker(attributes['endDate']),
      archived: !!article.archived,
      public: !!article.public,
    });
  }

  /**
   * The article read back after a save: the tab shows it, and the dialog holds it for the other tabs. The form then
   * counts as saved, so nothing typed before the save is copied onto the dialog's article again on leaving.
   */
  private keep(article: Article): void {
    this.article.set(article);
    this.context.article.set(article);
    const price = article.prices?.[0];
    this.form.patchValue({
      name: textInLanguage(article.name, this.language),
      shortDescription: textInLanguage(article.shortDescription, this.language),
      vat: price?.vat ?? null,
      net: price ? price.net : 0,
      currency: price?.currency ?? null,
      archived: !!article.archived,
      public: !!article.public,
    }, {emitEvent: false});
    this.form.markAsPristine();
  }

  /** Once the rates are read, Gross is the first price's net with its rate, where the net is not 0 */
  private async readRates(): Promise<void> {
    const rates = await loadVatRates(this.configuration).catch(() => [] as VatRate[]);
    this.rates.set(rates);
    const {net, vat, gross} = this.form.controls;
    const rate = vatValueOf(rates, vat.value);
    if (net.value && rate != null) gross.setValue(grossOf(net.value, rate), {emitEvent: false});
  }

  /** With `checkStripe`: a voucher's asset, the organisation and whether its Stripe account's details are submitted */
  private async readStripeAccount(article: Article): Promise<void> {
    const options = await loadArticlesOptions(this.configuration).catch(() => ({checkStripe: false}));
    this.checkStripe = !!options.checkStripe;
    if (this.checkStripe) {
      const assetId = article.stocks?.[0]?.attributes?.['asset'];
      if (article.type === 'voucher' && assetId) {
        const result = await this.assets.get<ArticleLedgerAsset>(assetId).catch(() => null);
        this.asset = result?.payload ?? null;
      }
      const organisationId = this.juicebox.getUserOrganisationId();
      this.organisation = organisationId ? await this.juicebox.getOrganisation(organisationId).catch(() => undefined) : undefined;
      if (this.organisation?.attributes?.account_id) {
        const result = await this.entities.checkDetailsSubmitted(this.organisation._id as string).catch(() => null);
        this.accountFinished = !!result?.payload?.detailsSubmitted;
      }
    }
    this.complete.set(true);
  }

  /**
   * "Public" switched on: without a finished Stripe account, an article whose net is not 0, or a voucher whose asset
   * has a minimum or a maximum price, goes back to not public a moment later, with the error
   */
  private checkOrganisation(switchedOn: boolean): void {
    if (!this.checkStripe || !switchedOn) return;
    const article = this.article();
    const net = this.form.controls.net.value ?? 0;
    const voucher = article?.type === 'voucher';
    if (net == 0 && !voucher) return;
    const canSell = !!this.organisation?.attributes?.account_id && this.accountFinished;
    if (canSell) return;
    const voucherPrice = voucher && (this.asset?.content?.['min_price']?.value || this.asset?.content?.['max_price']?.value);
    if (net != 0 || voucherPrice) {
      this.juicebox.showToast('error', this.i18n.transform('attention'), this.i18n.transform('article_not_shown'));
      setTimeout(() => this.form.controls.public.setValue(false), UNPUBLISH_DELAY_MS);
    }
  }

  /** The prices with the first one's net, VAT and currency as typed and no gross; one of net 0 for none */
  private pricesOf(article: Article, net: number | null): ArticlePrice[] {
    const prices = article.prices?.length ? article.prices : [{net: 0} as ArticlePrice];
    const {vat, currency} = this.form.getRawValue();
    const {gross: _gross, ...first} = prices[0];
    return [{...first, net: net as number, vat: vat as string, currency: currency as string}, ...prices.slice(1)];
  }

  /** A date with its time in the browser's time zone, at midnight without a time; none without a date */
  private dateOf(date: DateStruct | null, time: TimeFormat | null): Date | null {
    return date ? this.helper.toDBDate({...date, ...(time ?? {})}) : null;
  }

  /** The fields changed by hand go onto the dialog's article, for the other tabs */
  private keepTyped(): void {
    const controls = this.form.controls;
    if (!this.form.dirty) return;
    const value = this.form.getRawValue();
    const priceChanged = controls.gross.dirty || controls.net.dirty || controls.vat.dirty || controls.currency.dirty;
    const datesChanged = controls.startDate.dirty || controls.fromTime.dirty || controls.endDate.dirty || controls.toTime.dirty;
    this.context.article.update(article => {
      if (!article) return article;
      return {
        ...article,
        ...(controls.name.dirty ? {name: withText(article.name, this.language, value.name)} : {}),
        ...(controls.shortDescription.dirty ? {shortDescription: withText(article.shortDescription, this.language, value.shortDescription)} : {}),
        ...(priceChanged ? {prices: this.pricesOf(article, value.net)} : {}),
        ...(controls.archived.dirty ? {archived: value.archived} : {}),
        ...(controls.public.dirty ? {public: value.public} : {}),
        ...(datesChanged ? {attributes: {
          ...(article.attributes ?? {}),
          startDate: this.dateOf(value.startDate, value.fromTime),
          endDate: this.dateOf(value.endDate, value.toTime),
        }} : {}),
      };
    });
  }
}
