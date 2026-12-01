import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {CellDefDirective, ColumnConfig, DataTableComponent, PageEvent, SortState} from '../../../../../ui-components';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {DocumentRow, documentRowsOf} from './article-files';
import {sortRows} from '../../table-sort';

/**
 * Carl Stahl's Documents tab: the article's images and documents, read only, 10 to a page. A click on a header sorts
 * the rows of the page shown, as the old tab's table did.
 */
@Component({
  selector: 'app-article-documents',
  templateUrl: './article-documents.component.html',
  styleUrl: './article-documents.component.scss',
  imports: [DataTableComponent, CellDefDirective, ArticlesTranslationPipe],
  providers: [ArticlesTranslationPipe],
})
export class ArticleDocumentsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  protected readonly files = signal<DocumentRow[]>([]);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly pageSizes = [10, 20, 30, 50];
  protected readonly sort = signal<SortState>({prop: '', dir: ''});
  protected readonly pageRows = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return sortRows(this.files().slice(start, start + this.pageSize()), this.sort());
  });
  protected readonly columns: ColumnConfig[] = [
    {key: 'id', label: String(this.i18n.transform('document')), width: '18%', sortable: true},
    {key: 'fileType', label: String(this.i18n.transform('fileType')), width: '9%', sortable: true},
    {key: 'description', label: String(this.i18n.transform('name')), width: '14%', sortable: true},
    {key: 'language', label: String(this.i18n.transform('language')), width: '9%', sortable: true},
    {key: 'type', label: String(this.i18n.transform('document_type')), width: '18%', sortable: true},
    {key: 's3Url', label: String(this.i18n.transform('s3_url')), sortable: true},
  ];

  ngOnInit(): void {
    void this.load();
  }

  protected onPage(event: PageEvent): void {
    this.pageSize.set(event.pageSize);
    this.pageIndex.set(event.pageIndex);
  }

  private async load(): Promise<void> {
    const id = articleIdOf(this.route);
    if (!id) return;
    const result = await this.articles.get(id);
    if (!result?.success || !result.payload) return;
    const article = result.payload;
    this.files.set(documentRowsOf(article));
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: `${this.autoLanguage.transform(article.name)} - ${this.i18n.transform('documents')}`,
      link: ARTICLES_URL,
    });
  }
}
