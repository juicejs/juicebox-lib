import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {ColumnConfig, DataTableComponent, DialogService, SortState} from '../../../../../ui-components';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {sortRows} from '../../table-sort';
import {ArticlesService} from '../../articles.service';
import {Article, ArticleStock} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {EditStockData, EditStockDialogComponent} from './edit-stock-dialog.component';

/** A stock as the tab lists it: with its place among the article's stocks, and the first one with its lists' quantities */
export interface StockRow extends ArticleStock {
  index: number;
  quantityBooked?: number;
  interestListQuantity?: unknown;
  waitingListQuantity?: unknown;
}

/**
 * The article's stocks, in the article's order and as rows to show: where the article keeps a waiting or an interest
 * list, the first stock also shows its withdrawn quantity as booked and the article's list quantities.
 */
export function stockRows(article: Article): StockRow[] {
  const rows: StockRow[] = (article.stocks ?? []).map((stock, index) => ({...stock, index}));
  const attributes = article.attributes ?? {};
  if (rows.length && hasQueue(article)) {
    rows[0] = {
      ...rows[0],
      quantityBooked: rows[0].withdrawn,
      interestListQuantity: attributes['interestListQuantity'],
      waitingListQuantity: attributes['waitingListQuantity'],
    };
  }
  return rows;
}

/** Whether the article keeps a waiting list or an interest list quantity */
export function hasQueue(article: Article | null): boolean {
  return !!(article?.attributes?.['waitingListQuantity'] || article?.attributes?.['interestListQuantity']);
}

/**
 * The Stocks tab: the article's stocks, all on one page, sorted on the page by the column clicked. A click on a stock
 * opens "Edit stock", except for an article of Carl Stahl's channel shop, whose stocks can't be edited.
 */
@Component({
  selector: 'app-article-stocks',
  templateUrl: './article-stocks.component.html',
  styleUrl: './article-stocks.component.scss',
  imports: [DataTableComponent],
  providers: [ArticlesTranslationPipe],
})
export class ArticleStocksComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  private readonly articleId = articleIdOf(this.route);
  private readonly article = signal<Article | null>(null);
  private readonly stocks = signal<StockRow[]>([]);
  protected readonly sort = signal<SortState>({prop: '', dir: ''});

  protected readonly rows = computed(() => sortRows(this.stocks(), this.sort()));
  /** Every stock on one page */
  protected readonly pageSize = computed(() => Math.max(1, this.rows().length));
  protected readonly pageSizeOptions: number[] = [];

  protected readonly columns = computed<ColumnConfig[]>(() => [
    {key: 'strategy', label: this.i18n.transform('strategy'), sortable: true},
    {key: 'quantity', label: this.i18n.transform('quantity'), sortable: true},
    {key: 'withdrawn', label: this.i18n.transform('withdrawn'), sortable: true},
    {key: 'purchaseLimit', label: this.i18n.transform('purchase_limit'), sortable: true},
    {key: 'minimumPurchaseLimit', label: this.i18n.transform('minimum_purchase_limit'), sortable: true},
    {key: 'total', label: this.i18n.transform('total'), sortable: true},
    ...(hasQueue(this.article()) ? [
      {key: 'quantityBooked', label: this.i18n.transform('quantityBooked'), sortable: true},
      {key: 'interestListQuantity', label: this.i18n.transform('interestListQuantity'), sortable: true},
      {key: 'waitingListQuantity', label: this.i18n.transform('waitingListQuantity'), sortable: true},
    ] : []),
  ]);

  async ngOnInit(): Promise<void> {
    const article = await this.load();
    if (!article) return;
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: `${this.autoLanguage.transform(article.name)} - ${this.i18n.transform('stocks')}`,
      link: ARTICLES_URL,
    });
  }

  protected onSort(sort: SortState): void {
    this.sort.set(sort);
  }

  /** "Edit stock"; only its × and Cancel close it. A save lists the stocks again. */
  protected open(stock: StockRow): void {
    const article = this.article();
    // Carl Stahl's channel shop keeps its stocks itself
    if (!article || article.attributes?.['channel']) return;
    this.dialog
      .open<EditStockDialogComponent, EditStockData, boolean>(EditStockDialogComponent, {
        data: {articleId: article._id, stock},
        width: '560px',
        disableClose: true,
        closeOnEscape: false,
      })
      .closed.subscribe(saved => {
        if (saved) void this.load();
      });
  }

  private async load(): Promise<Article | null> {
    if (!this.articleId) return null;
    const result = await this.articles.get(this.articleId);
    if (!result?.success || !result.payload) return null;
    this.article.set(result.payload);
    this.stocks.set(stockRows(result.payload));
    return result.payload;
  }
}
