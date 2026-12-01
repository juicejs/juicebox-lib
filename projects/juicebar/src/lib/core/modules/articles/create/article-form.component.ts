import {NgTemplateOutlet} from '@angular/common';
import {Component, computed, inject, OnInit, output, signal} from '@angular/core';
import {outputFromObservable, toObservable, toSignal} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators} from '@angular/forms';
import {distinctUntilChanged} from 'rxjs';
import {
  DatepickerComponent,
  DateStruct,
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  TimepickerComponent,
  TimeStruct,
} from '../../../../ui-components';
import {AssetSelectorComponent} from '../../../shared/components/asset-selector/asset-selector.component';
import {ASSET_KINDS, AssetKind, LedgerAsset} from '../../../shared/components/asset-selector/asset-selector.types';
import {AssetsService} from '../../../shared/components/asset-selector/assets.service';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {HelperService} from '../../../shared/services/helper.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {Result} from '../../../shared/types/Result';
import {ARTICLES_URL, grossOf, loadVatRates, netOf, vatValueOf} from '../articles-shared';
import {ArticlesService} from '../articles.service';
import {Article, ArticleType, VatRate} from '../articles.types';
import {ArticlesTranslationPipe} from '../i18n/articles.translation';
import {currencies} from '../currencies';
import {StockStrategiesService, StockStrategy} from './stock-strategies.service';
import {StockSetup} from '../articles.types';

/** A stock parameter of the chosen strategy, with its field */
export interface StockParameterField {
  name: string;
  /** `number` and `text` are fields, `reference:asset` is the asset field; another type is not shown */
  type: string;
  required: boolean;
  control: FormControl<any>;
}

/** The asset kind an article type sells; any other type takes the last kind the configuration has */
const KIND_OF_TYPE: Record<string, string> = {ticket: 'tickets', voucher: 'vouchers', coupon: 'coupons'};
/** An asset sold by one of these strategies asks for the tickets over the entire booking period */
const CALENDAR_STRATEGIES = ['tickets:calendar', 'group:tickets:calendar'];
/** For a ticket the asset's quantity shows only for an asset of this strategy */
const UNIQUE_TICKET_STRATEGY = 'tickets:nfa-issue:increment-one';
/** The stock parameters sent as whole numbers; the others are sent as typed */
const WHOLE_NUMBER_PARAMETERS = ['total', 'purchaseLimit'];

/** A required stock parameter is filled; 0 counts as empty, as the old form checked it */
const filled: ValidatorFn = control =>
  control.value && control.value !== '0' ? null : {required: true};

/** A strategy's parameters by name, Total first, as the old form showed them */
export function strategyParameters(strategy: StockStrategy | null): Array<{name: string; type: string; required: boolean}> {
  const parameters = Object.entries(strategy?.params ?? {})
    .map(([name, parameter]) => ({name, type: parameter?.type ?? '', required: !!parameter?.required}));
  const total = parameters.findIndex(parameter => parameter.name === 'total');
  if (total > 0) parameters.unshift(...parameters.splice(total, 1));
  return parameters;
}

/**
 * The article form: its type from the configuration, its name, its price as gross, VAT and net, a currency, a stock
 * strategy for the type with its parameters (for a ticket, voucher or coupon the ledger asset it is sold from), the
 * quantity for sale and a period. The create page and the offers module's dialog show it with their own "Create",
 * which calls `submit()`; Enter in a field does the same. `valid` tells whether it can be created, `created` hands on
 * the backend's answer once it is.
 */
@Component({
  selector: 'app-article-form',
  templateUrl: './article-form.component.html',
  styleUrl: './article-form.component.scss',
  imports: [
    NgTemplateOutlet,
    ReactiveFormsModule,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ErrorComponent,
    SelectComponent,
    OptionComponent,
    DatepickerComponent,
    TimepickerComponent,
    AssetSelectorComponent,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticleFormComponent implements OnInit {
  private readonly service = inject(ArticlesService);
  private readonly stockStrategies = inject(StockStrategiesService);
  private readonly assets = inject(AssetsService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly helper = inject(HelperService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  readonly form = new FormGroup({
    type: new FormControl<string | null>('product'),
    name: new FormControl('', {nonNullable: true, validators: Validators.required}),
    gross: new FormControl<number | null>(null, Validators.required),
    vat: new FormControl<string | null>(null, Validators.required),
    net: new FormControl<number | null>(null, Validators.required),
    currency: new FormControl<string | null>(null),
    stockType: new FormControl<string | null>(null, Validators.required),
    params: new FormGroup<Record<string, FormControl<any>>>({}),
    quantity: new FormControl<number | null>(null, Validators.required),
    startDate: new FormControl<DateStruct | string | null>(null),
    fromTime: new FormControl<TimeStruct | null>(null),
    endDate: new FormControl<DateStruct | string | null>(null),
    toTime: new FormControl<TimeStruct | null>(null),
  });

  /** The form's validity, each time it is worked out again */
  private readonly formStatus = toSignal(this.form.statusChanges, {initialValue: this.form.status});

  private readonly types = signal<ArticleType[]>([]);
  protected readonly typeSearch = signal('');
  /** The types whose name contains what is typed, by title and description through the dictionary */
  protected readonly typeOptions = computed(() => {
    const typed = this.typeSearch().toLowerCase();
    return this.types()
      .filter(type => !typed || String(type.name ?? '').toLowerCase().includes(typed))
      .map(type => ({name: type.name, title: this.dictionaryText(type.title), description: this.dictionaryText(type.description)}));
  });

  private readonly vatRates = signal<VatRate[]>([]);
  protected readonly vatSearch = signal('');
  /** The rates whose name or rate contains what is typed */
  protected readonly vatOptions = computed(() => {
    const typed = this.vatSearch().toLowerCase();
    return this.vatRates().filter(rate => !typed || `${rate.name} ${rate.value}`.toLowerCase().includes(typed));
  });

  protected readonly currencySearch = signal('');
  /** The currencies whose ISO code contains what is typed */
  protected readonly currencyOptions = computed(() => {
    const typed = this.currencySearch().toLowerCase();
    return typed ? currencies.filter(currency => currency.iso.toLowerCase().includes(typed)) : currencies;
  });

  /** The asset kinds, off unless the configuration offers their type and does not mark it `disabled` */
  protected readonly kinds = signal<AssetKind[]>(ASSET_KINDS.map(kind => ({...kind, disabled: true})));
  /** The last kind whose type the configuration has */
  private readonly lastKind = signal('');
  protected readonly selectedType = signal<string | null>(null);
  protected readonly isTicket = computed(() => this.selectedType() === 'ticket');
  /** The asset kind of the article type: the asset field's placeholder and where the dialog starts */
  protected readonly kind = computed(() => KIND_OF_TYPE[this.selectedType() ?? ''] ?? this.lastKind());

  protected readonly strategies = signal<StockStrategy[]>([]);
  private readonly strategy = signal<StockStrategy | null>(null);
  protected readonly parameters = signal<StockParameterField[]>([]);
  protected readonly assetParameters = computed(() => this.parameters().filter(parameter => parameter.type === 'reference:asset'));

  protected readonly selectedAsset = signal<LedgerAsset | null>(null);
  private readonly assetStrategy = signal<string | null>(null);
  protected readonly uniqueTicket = computed(() => this.assetStrategy() === UNIQUE_TICKET_STRATEGY);
  protected readonly calendarTicket = computed(() => CALENDAR_STRATEGIES.includes(this.assetStrategy() ?? ''));

  /** The type has a stock strategy and every field and required stock parameter is filled */
  readonly canCreate = computed(() => !!this.strategy() && this.formStatus() === 'VALID');
  /** Whether the article can be created, each time that changes */
  readonly valid = outputFromObservable(toObservable(this.canCreate).pipe(distinctUntilChanged()));
  /** The backend's answer once the article is created */
  readonly created = output<Result<Article>>();

  /** Counts the readings, so a slower older answer can't replace a newer one */
  private typeRequest = 0;
  private assetRequest = 0;
  private submitting = false;

  async ngOnInit(): Promise<void> {
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.i18n.transform('create_article'),
      link: ARTICLES_URL,
    });
    const [config, rates] = await Promise.all([
      this.configuration.getByKey('juicecommerce:articles').catch(() => null),
      loadVatRates(this.configuration).catch(() => [] as VatRate[]),
    ]);
    this.vatRates.set(rates);
    const options = config?.success ? config.payload?.options : null;
    if (!options) return;
    const types: ArticleType[] = options.types ?? [];
    this.types.set(types);
    this.kinds.set(ASSET_KINDS.map(kind => {
      const configured = types.find(type => type.name == kind.filter);
      return {...kind, disabled: configured ? !!configured.disabled : true};
    }));
    this.lastKind.set([...ASSET_KINDS].reverse().find(kind => types.some(type => type.name == kind.filter))?.name ?? '');
    // The first configured type is chosen at first
    const first = types[0];
    if (!first) return;
    this.form.controls.type.setValue(first.name);
    await this.selectType(first.name);
  }

  /**
   * Creates the article, as the page's "Create" and Enter in a field do, once the form is valid. A refusal shows the
   * backend's reason; the form stays as it is either way. The answer is handed back, and on success also to `created`.
   */
  async submit(): Promise<Result<Article> | null> {
    const strategy = this.strategy();
    if (this.submitting || !strategy || !this.form.valid) return null;
    this.submitting = true;
    try {
      const value = this.form.getRawValue();
      const stocks: StockSetup = {strategy: strategy.key, quantity: value.quantity as number, params: this.parameterValues()};
      const article = {
        name: value.name,
        slug: this.juicebox.slugify(value.name),
        type: value.type,
        price: {net: value.net, vat: value.vat, currency: value.currency},
        stocks,
        attributes: {
          startDate: this.dateOf(value.startDate, value.fromTime),
          endDate: this.dateOf(value.endDate, value.toTime),
        },
      };
      const result: Result<Article> | null = await this.service.create(article, this.language).catch(() => null);
      if (!result?.success) {
        const reason = result?.error ? this.i18n.transform(result.error) : undefined;
        this.juicebox.showToast('error', this.i18n.transform('error'), reason);
        return result;
      }
      this.created.emit(result);
      return result;
    } finally {
      this.submitting = false;
    }
  }

  /** Enter in one of the form's fields creates the article */
  protected onEnter(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    void this.submit();
  }

  /**
   * A type reads its stock strategies and chooses the first; it clears the asset, its quantity limit and the stock
   * parameters typed. Cleared, no strategy is left.
   */
  protected async selectType(name: string | null): Promise<void> {
    const request = ++this.typeRequest;
    this.selectedType.set(name);
    this.clearAsset();
    this.strategies.set([]);
    this.setStrategy(null, false);
    if (!name) return;
    const result = await this.stockStrategies.getAvailableStockStrategies(name).catch(() => null);
    if (request !== this.typeRequest) return;
    const strategies = Array.isArray(result?.payload) ? result.payload : [];
    this.strategies.set(strategies);
    this.setStrategy(strategies[0] ?? null, false);
  }

  /** Another stock strategy shows its parameters, with what was typed for the ones they share; cleared, none */
  protected selectStrategy(key: string | null): void {
    this.setStrategy(this.strategies().find(strategy => strategy.key === key) ?? null, true);
  }

  /**
   * The asset chosen in the dialog becomes the parameter's value; it is read again for its quantity, its strategy's
   * `activeTicketsNumber` where it has one, which the quantity for sale may not exceed.
   */
  protected async assetSelected(asset: LedgerAsset, parameter: StockParameterField): Promise<void> {
    const request = ++this.assetRequest;
    parameter.control.setValue(asset.id);
    this.selectedAsset.set(asset);
    const result = await this.assets.get(asset.id).catch(() => null);
    if (request !== this.assetRequest) return;
    const strategy = result?.payload?.strategy;
    const quantity: number | undefined = strategy?.params?.['activeTicketsNumber'] || asset.quantity;
    this.selectedAsset.set({...asset, quantity});
    this.assetStrategy.set(strategy?.key ?? null);
    const control = this.form.controls.quantity;
    control.setValidators(quantity == null ? Validators.required : [Validators.required, Validators.max(quantity)]);
    control.updateValueAndValidity();
  }

  /** Typing a gross works out the net with the chosen rate */
  protected onGross(text: string): void {
    const rate = vatValueOf(this.vatRates(), this.form.controls.vat.value);
    if (text && rate != null) this.form.controls.net.setValue(netOf(Number(text), rate));
  }

  /** Typing a net works out the gross with the chosen rate */
  protected onNet(text: string): void {
    const rate = vatValueOf(this.vatRates(), this.form.controls.vat.value);
    if (text && rate != null) this.form.controls.gross.setValue(grossOf(Number(text), rate));
  }

  /** A rate works out the gross from the net, or where there is no net the net from the gross */
  protected onVat(key: string | null): void {
    const rate = key == null ? undefined : vatValueOf(this.vatRates(), key);
    if (rate == null) return;
    const {net, gross} = this.form.controls;
    if (net.value) gross.setValue(grossOf(net.value, rate));
    else if (gross.value) net.setValue(netOf(gross.value, rate));
  }

  private setStrategy(strategy: StockStrategy | null, keepTyped: boolean): void {
    const typed: Record<string, unknown> = keepTyped ? this.form.controls.params.getRawValue() : {};
    this.strategy.set(strategy);
    this.form.controls.stockType.setValue(strategy?.key ?? null);
    const fields = strategyParameters(strategy).map(parameter => ({
      ...parameter,
      control: new FormControl<any>(typed[parameter.name] ?? null, parameter.required ? filled : null),
    }));
    this.parameters.set(fields);
    this.form.setControl('params', new FormGroup(Object.fromEntries(fields.map(field => [field.name, field.control]))));
  }

  /** No asset: no quantity limit, no "Available quantity:", no calendar hint */
  private clearAsset(): void {
    this.assetRequest++;
    this.selectedAsset.set(null);
    this.assetStrategy.set(null);
    const control = this.form.controls.quantity;
    control.setValidators(Validators.required);
    control.updateValueAndValidity();
  }

  /** The stock parameters given; Total and Purchase limit as whole numbers, the others as typed */
  private parameterValues(): Record<string, unknown> {
    const values: Record<string, unknown> = {};
    for (const field of this.parameters()) {
      const value = field.control.value;
      if (value == null || value === '') continue;
      values[field.name] = WHOLE_NUMBER_PARAMETERS.includes(field.name) ? parseInt(String(value), 10) : value;
    }
    return values;
  }

  /** A date with its time in the browser's time zone, at midnight without a time; nothing without a date */
  private dateOf(date: DateStruct | string | null, time: TimeStruct | null): Date | null {
    if (!date || typeof date !== 'object') return null;
    return this.helper.toDBDate({...date, ...(time ?? {})});
  }

  /** A type's title or description through the dictionary, as it stands where the dictionary lacks it */
  private dictionaryText(text: string | undefined): string {
    if (!text) return '';
    return String(this.i18n.transform(text) ?? '').replace('@', '');
  }
}
