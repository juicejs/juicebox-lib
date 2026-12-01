import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  FormFieldComponent,
  IconComponent,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  TooltipDirective,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';

/** How many articles "Add article" offers */
const OFFERED = 10;

/**
 * The Package tab of an article of type `package`: the articles it holds, by name. "Add article" offers the shop's
 * articles not archived, oldest first, those already held unselectable; each change is saved on the package at once,
 * without a question or a notice.
 */
@Component({
  selector: 'app-article-package',
  templateUrl: './article-package.component.html',
  styleUrl: './article-package.component.scss',
  imports: [
    DataTableComponent,
    CellDefDirective,
    FormFieldComponent,
    LabelComponent,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    PromiseButtonDirective,
    AutoLanguagePipe,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticlePackageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  private readonly language = this.juicebox.getLanguage();

  protected readonly article = signal<Article | null>(null);
  /** The tab's own copy of the package's articles (`attributes.articles`) */
  private readonly held = signal<string[]>([]);
  /** The package's articles, as their reads answer */
  protected readonly rows = signal<Article[]>([]);
  /** What "Add article" found */
  private readonly found = signal<Article[]>([]);
  protected readonly options = computed(() => {
    const held = this.held();
    return this.found().map(article => ({article, disabled: held.includes(article._id)}));
  });
  protected readonly chosen = signal<string | null>(null);
  protected readonly addPromise = signal<Promise<void> | null>(null);
  protected readonly pageSizeOptions: number[] = [];
  protected readonly columns: ColumnConfig[] = [
    {key: 'name', label: this.i18n.transform('name')},
    {key: 'actions', label: this.i18n.transform('action'), width: '96px', align: 'right', ellipsis: false},
  ];
  private searchRequest = 0;

  async ngOnInit(): Promise<void> {
    const id = articleIdOf(this.route);
    if (!id) return;
    const result = await this.articles.get(id);
    if (!result?.success || !result.payload) return;
    const article = result.payload;
    this.article.set(article);
    this.held.set([...(article.attributes?.['articles'] ?? [])]);
    if (article.name) {
      this.juicebox.navigationEvent({
        location: this.i18n.transform('articles'),
        subject: this.autoLanguage.transform(article.name),
        link: ARTICLES_URL,
      });
    }
    void this.search();
    for (const articleId of this.held()) void this.list(articleId);
  }

  /** Typing in "Add article" searches the names in the admin's language */
  protected typed(text: string): void {
    void this.search(text);
  }

  protected add(): void {
    this.addPromise.set(this.addArticle());
  }

  /** Takes the article out of the package at once: its row goes, then the backend drops its id */
  protected async remove(row: Article): Promise<void> {
    const article = this.article();
    if (!article) return;
    this.rows.update(rows => rows.filter(listed => listed !== row));
    this.held.update(ids => {
      const index = ids.indexOf(row._id);
      return index === -1 ? ids : [...ids.slice(0, index), ...ids.slice(index + 1)];
    });
    await this.articles.put(article._id, {article: row._id, delete: true, public: article.public, archived: article.archived});
    await this.search();
  }

  private async addArticle(): Promise<void> {
    const article = this.article();
    const chosen = this.chosen();
    if (!article || !chosen) return;
    this.held.update(ids => [...ids, chosen]);
    await this.articles.put(article._id, {article: chosen, public: article.public, archived: article.archived});
    void this.list(chosen);
    this.chosen.set(null);
    await this.search();
  }

  /** Reads an article of the package and lists it */
  private async list(articleId: string): Promise<void> {
    const result = await this.articles.get(articleId);
    const listed = result?.payload;
    if (listed) this.rows.update(rows => [...rows, listed]);
  }

  /** The first articles not archived, oldest first, whose name in the admin's language has the text */
  private async search(text?: string): Promise<void> {
    const request = ++this.searchRequest;
    const result = await this.articles.fetch(0, OFFERED, {
      sort: {prop: 'created', dir: 'asc'},
      filter: [{property: 'name', fullText: true, language: this.language, term: text}],
      filters: {archived: false, type: null},
    });
    if (request !== this.searchRequest) return;
    this.found.set(result?.payload?.items ?? []);
  }
}
