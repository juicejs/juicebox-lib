import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {ColumnConfig, DataTableComponent, SortState} from '../../../../../ui-components';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {sortRows} from '../../table-sort';
import {StockDelivery} from '../../articles.types';

/** One row of the tab: a stock's strategy and days */
export interface DeliveryRow {
  deliveryStrategy?: string;
  days?: number;
}

/** One row per stock of the article, in the order the article holds them */
export function deliveryRowsOf(article: Article): DeliveryRow[] {
  return (article.stocks ?? []).map(stock => {
    const {deliveryStrategy, delivery} = stock as StockDelivery;
    return {deliveryStrategy, days: delivery};
  });
}

/**
 * Carl Stahl's Delivery time tab: the delivery strategy and days of each of the article's stocks, all on one page and
 * read only. A click on a header sorts the rows.
 */
@Component({
  selector: 'app-article-delivery-time',
  templateUrl: './article-delivery-time.component.html',
  styleUrl: './article-delivery-time.component.scss',
  imports: [DataTableComponent, ArticlesTranslationPipe],
  providers: [ArticlesTranslationPipe],
})
export class ArticleDeliveryTimeComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  private readonly deliveries = signal<DeliveryRow[]>([]);
  protected readonly sort = signal<SortState>({prop: '', dir: ''});
  protected readonly rows = computed(() => sortRows(this.deliveries(), this.sort()));
  /** All rows on one page */
  protected readonly pageSize = computed(() => Math.max(this.rows().length, 1));
  protected readonly columns: ColumnConfig[] = [
    {key: 'deliveryStrategy', label: String(this.i18n.transform('strategy')), sortable: true},
    {key: 'days', label: String(this.i18n.transform('days')), sortable: true},
  ];

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    const id = articleIdOf(this.route);
    if (!id) return;
    const result = await this.articles.get(id);
    if (!result?.success || !result.payload) return;
    const article = result.payload;
    this.deliveries.set(deliveryRowsOf(article));
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: `${this.autoLanguage.transform(article.name)} - ${this.i18n.transform('delivery_time')}`,
      link: ARTICLES_URL,
    });
  }
}
