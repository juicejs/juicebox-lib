import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogService,
  IconComponent,
  } from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {textIn, textInLanguage} from '../../../offers/offers-shared';
import {billboardIdOf, BILLBOARDS_URL} from '../../billboards-shared';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {AddArticleDialogComponent, AddArticleDialogData} from './add-article-dialog.component';

/** A listed article: its id and its name in the admin's language, else in its first language */
export interface BillboardArticleRow {
  _id: string;
  name: string;
}

/**
 * The Articles tab of an opened billboard: its articles, in the billboard's order, by name, each with a bin that takes
 * it out of the billboard at once. "Add" opens "Add article". Nothing checks a permission, asks first or shows a notice.
 */
@Component({
  selector: 'app-billboard-articles',
  templateUrl: './billboard-articles.component.html',
  styleUrl: './billboard-articles.component.scss',
  imports: [DataTableComponent, CellDefDirective, ButtonComponent, IconComponent, BillboardsTranslationPipe],
  providers: [BillboardsTranslationPipe],
})
export class BillboardArticlesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly billboards = inject(BillboardsService);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  private readonly billboardId = billboardIdOf(this.route);

  /** "Name" and "Action"; no header sorts */
  protected readonly columns: ColumnConfig[] = [
    {key: 'name', label: String(this.i18n.transform('name')), listRole: 'name'},
    {key: 'action', label: String(this.i18n.transform('action')), width: '120px', ellipsis: false, listRole: 'actions'},
  ];
  /** Until the list is read: the table shows a spinner instead of "No data to display" */
  protected readonly loading = signal(true);
  protected readonly rows = signal<BillboardArticleRow[]>([]);

  /** The id of the billboard as read; none where it cannot be read */
  private readId: string | null = null;
  /** Counts the listings, so a slower older one can't replace a newer one */
  private request = 0;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    // "Add" stands above the list, on for every staff member
    this.juicebox.setActionButtons([
      {title: this.i18n.transform('add'), type: 'btn', callback: () => this.add()},
    ]);
    if (!this.billboardId) return this.loading.set(false);
    const result = await this.billboards.get(this.billboardId).catch(() => null);
    const billboard = result?.success ? result.payload : null;
    if (!billboard?._id || this.destroyed) return this.loading.set(false);
    this.readId = billboard._id;
    this.juicebox.navigationEvent({
      location: this.i18n.transform('billboards'),
      subject: textInLanguage(billboard.title, this.language),
      link: BILLBOARDS_URL,
    });
    await this.list(billboard.articles ?? []);
  }

  /** The bin: off the list at once, without a question; then `deleteArticle`, whose answer is not looked at */
  remove(row: BillboardArticleRow): void {
    if (!this.readId) return;
    this.rows.update(rows => rows.filter(listed => listed !== row));
    void this.billboards.removeArticle(this.readId, row._id).catch(() => null);
  }

  /** "Add article": a click outside and Escape leave it open; each "Add" in it hands back the billboard's articles */
  protected add(): void {
    const id = this.readId ?? this.billboardId;
    if (!id) return;
    const data: AddArticleDialogData = {billboardId: id};
    const dialogRef = this.dialog.open<AddArticleDialogComponent, AddArticleDialogData>(AddArticleDialogComponent,
      {data, disableClose: true, closeOnEscape: false});
    (dialogRef.componentInstance as AddArticleDialogComponent | null)?.added.subscribe(articles => void this.list(articles));
  }

  /** Each article read at once, listed in the order given; an article that cannot be read is left out */
  private async list(ids: string[]): Promise<void> {
    const request = ++this.request;
    this.loading.set(true);
    const answers = await Promise.all(ids.map(id => this.articles.get(id).catch(() => null)));
    if (request !== this.request || this.destroyed) return;
    this.rows.set(answers.flatMap(answer => {
      const article = answer?.success ? answer.payload : null;
      return article?._id ? [{_id: article._id, name: textIn(article.name, this.language)}] : [];
    }));
    this.loading.set(false);
  }
}
