import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogService,
  IconComponent,
  TooltipDirective,
} from '../../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {ChannelService} from '../../../../shared/services/channel.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf, grossOf, loadVatRates} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article, ArticlePrice, VatRate} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AddPriceDialogComponent, AddPriceDialogData, PriceDialogResult} from './add-price-dialog.component';
import {EditPriceDialogComponent, EditPriceDialogData} from './edit-price-dialog.component';
import {amountText, loadPriceTerms, PriceTerm} from './prices-shared';

/** One row of the list: the price as the article stores it, and what the columns show */
export interface PriceRow {
  /** The price's place among the article's prices */
  index: number;
  price: ArticlePrice;
  term: string;
  net: string;
  vat: string;
  gross: string;
  /** The price's currency as stored, else its term's */
  currency: string;
}

/**
 * The rows of an article's prices: the term's name (its key where no term has it), the net and the gross with two
 * decimals and the currency's symbol (nothing without a currency or with a net of 0), the VAT rate's name and value.
 * A price without a currency is listed with its term's.
 */
export function priceRows(prices: ArticlePrice[], terms: PriceTerm[], vats: VatRate[]): PriceRow[] {
  return prices.map((price, index) => {
    const term = price.term ? terms.find(candidate => candidate.key == price.term) : undefined;
    const currency = price.currency || term?.currency || '';
    const rate = price.vat ? vats.find(vat => vat.key == price.vat) : undefined;
    const shown = !!currency && !!price.net;
    // The net itself where no rate has the price's key; nothing for a price without a VAT
    const gross = !price.vat ? undefined : rate ? grossOf(price.net, rate.value) : price.net;
    return {
      index,
      price,
      term: !price.term ? '' : term ? term.name ?? '' : price.term,
      net: shown ? amountText(price.net, currency) : '',
      vat: rate ? `${rate.name} - ${rate.value}` : '',
      gross: shown && gross ? amountText(gross, currency) : '',
      currency,
    };
  });
}

/**
 * The Prices tab: the article's prices, all on one page, "Add price" as the tab's action, a click on a row to change
 * the price, and edit and delete on each row. An article with a channel (Carl Stahl's) has its prices added and
 * changed only when it is a training.
 */
@Component({
  selector: 'app-article-prices',
  templateUrl: './article-prices.component.html',
  imports: [DataTableComponent, CellDefDirective, ButtonComponent, IconComponent, TooltipDirective, ArticlesTranslationPipe],
  providers: [ArticlesTranslationPipe],
})
export class ArticlePricesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly configuration = inject(ConfigurationService);
  private readonly channels = inject(ChannelService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  private destroyed = false;
  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  protected readonly article = signal<Article | null>(null);
  private readonly terms = signal<PriceTerm[]>([]);
  private readonly vats = signal<VatRate[]>([]);

  protected readonly rows = computed(() => priceRows(this.article()?.prices ?? [], this.terms(), this.vats()));
  /** All on one page */
  protected readonly pageSize = computed(() => Math.max(this.rows().length, 1));
  /** Prices are added and changed for an article without a channel, and for a training */
  protected readonly canChange = computed(() => {
    const article = this.article();
    return !!article && (!article.attributes?.['channel'] || article.type === 'training');
  });
  /** Channel access to `update` in the article's channel, where channel access is set; read when the article is read */
  protected readonly channelUpdate = signal(false);
  protected readonly editDisabled = computed(() => this.article()?.type !== 'training' || !this.channelUpdate());

  protected readonly columns: ColumnConfig[] = [
    {key: 'term', label: this.i18n.transform('term')},
    {key: 'net', label: this.i18n.transform('net')},
    {key: 'vat', label: this.i18n.transform('vat')},
    {key: 'gross', label: this.i18n.transform('gross')},
    {key: 'currency', label: this.i18n.transform('currency')},
    {key: 'type', label: this.i18n.transform('type')},
    {key: 'actions', label: this.i18n.transform('actions'), width: '100px', align: 'right', ellipsis: false},
  ];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  /** A click on a row changes its price, where the article's prices can be changed */
  protected onSelect(row: PriceRow): void {
    if (this.canChange()) this.openEditDialog(row);
  }

  protected openEditDialog(row: PriceRow): void {
    const article = this.article();
    if (!article) return;
    this.dialog
      .open<EditPriceDialogComponent, EditPriceDialogData, PriceDialogResult>(EditPriceDialogComponent, {
        data: {
          articleId: article._id,
          price: {term: row.price.term, vat: row.price.vat, net: row.price.net, currency: row.currency, index: row.index},
        },
        disableClose: true,
        closeOnEscape: false,
      })
      .closed.subscribe(result => {
        if (result?.success) void this.load();
      });
  }

  /** Asks first; removes the price as the article stores it, without what the tab worked out for the list */
  protected deletePrice(row: PriceRow): void {
    const article = this.article();
    if (!article) return;
    this.dialog
      .open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {
        data: {subject: row.term, action: this.i18n.transform('delete'), destructive: true},
      })
      .closed.subscribe(async confirmed => {
        if (!confirmed) return;
        const result = await this.articles.deletePrice(article._id, {price: row.price});
        if (!result?.success) {
          this.juicebox.showToast('warning', this.i18n.transform(result?.error));
          return;
        }
        this.juicebox.showToast('success', this.i18n.transform(result.payload));
        await this.load();
      });
  }

  private openAddDialog(): void {
    const article = this.article();
    if (!article) return;
    this.dialog
      .open<AddPriceDialogComponent, AddPriceDialogData, PriceDialogResult>(AddPriceDialogComponent, {
        data: {articleId: article._id},
        disableClose: true,
        closeOnEscape: false,
      })
      .closed.subscribe(result => {
        if (result?.success) void this.load();
      });
  }

  /** The article, the VAT rates where it has prices, and the price terms */
  private async load(): Promise<void> {
    const id = articleIdOf(this.route);
    if (!id) return;
    const request = ++this.request;
    const result = await this.articles.get(id);
    if (request !== this.request || !result?.success || !result.payload) return;
    const article = result.payload;
    const [vats, terms] = await Promise.all([
      article.prices?.length ? loadVatRates(this.configuration) : Promise.resolve(this.vats()),
      loadPriceTerms(this.configuration),
    ]);
    if (request !== this.request) return;
    this.vats.set(vats);
    this.terms.set(terms);
    this.article.set(article);
    this.channelUpdate.set(this.channels.isChannelAllowed(article?.attributes?.['channel'], 'update'));

    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.autoLanguage.transform(article.name) + ' - ' + this.i18n.transform('prices'),
      link: ARTICLES_URL,
    });
    if (!this.destroyed) {
      this.juicebox.setActionButtons(this.canChange() ? [{
        title: this.i18n.transform('add_price'),
        icon: 'add',
        type: 'btn-primary',
        callback: () => this.openAddDialog(),
      }] : []);
    }
  }
}
