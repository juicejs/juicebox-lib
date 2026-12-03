import {Component, computed, forwardRef, inject, OnInit, signal} from '@angular/core';
import {
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  IconComponent,
  PageEvent,
  ProgressSpinnerComponent,
  SortState,
} from '../../../../../ui-components';
import {AssetContentItem, assetContentItems} from '../../../../shared/components/asset-selector/asset-content';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {sortRows} from '../../../articles/table-sort';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ArticleVisitor} from '../../offers.types';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';

/** The visitors the tab reads: the first page of 100 */
const READ_PAGE_SIZE = 100;
/** The visitors a page of the list shows */
const PAGE_SIZE = 10;

/** A visitor as the list shows it: with the content of its asset */
export interface VisitorRow extends ArticleVisitor {
  content: AssetContentItem[];
}

/**
 * The Visitors tab of "Edit article": the customers who bought the article, read when the tab opens, with their
 * quantity and their asset's content, 10 a page. The tab changes nothing; the dialog's "Save" saves nothing here.
 */
@Component({
  selector: 'app-offer-article-visitors',
  templateUrl: './offer-article-visitors.component.html',
  styleUrl: './offer-article-visitors.component.scss',
  imports: [DataTableComponent, CellDefDirective, IconComponent, ProgressSpinnerComponent, OffersTranslationPipe],
  providers: [
    OffersTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleVisitorsComponent)},
  ],
})
export class OfferArticleVisitorsComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);

  protected readonly loading = signal(true);
  private readonly visitors = signal<VisitorRow[]>([]);
  /** How many visitors the backend counted */
  protected readonly count = signal(0);
  protected readonly page = signal(0);
  /** A click on "Quantity" sorts the visitors read, as the old table's header did */
  protected readonly sort = signal<SortState>({prop: '', dir: ''});
  protected readonly rows = computed(() => {
    const start = this.page() * PAGE_SIZE;
    return sortRows(this.visitors(), this.sort()).slice(start, start + PAGE_SIZE);
  });
  protected readonly pageSize = PAGE_SIZE;
  protected readonly pageSizeOptions: number[] = [];
  protected readonly columns: ColumnConfig[] = [
    {key: 'name', label: this.i18n.transform('name')},
    {key: 'title', label: this.i18n.transform('asset')},
    {key: 'quantity', label: this.i18n.transform('quantity'), sortable: true},
    {key: 'content', label: this.i18n.transform('details'), ellipsis: false},
  ];

  async ngOnInit(): Promise<void> {
    const article = this.context.article();
    if (!article) return;
    const result = await this.offers.fetchArticleVisitors(0, READ_PAGE_SIZE, article._id).catch(() => null);
    const language = this.juicebox.getLanguage();
    const owners: ArticleVisitor[] = result?.owners ?? [];
    this.visitors.set(owners.map(owner => ({...owner, content: assetContentItems(owner.asset as any, language)})));
    this.count.set(result?.count ?? 0);
    this.loading.set(false);
  }

  /** The tab changes nothing */
  async save(): Promise<void> {}

  protected changePage(event: PageEvent): void {
    this.page.set(event.pageIndex);
  }

  protected onSort(sort: SortState): void {
    this.sort.set(sort);
    this.page.set(0);
  }
}
