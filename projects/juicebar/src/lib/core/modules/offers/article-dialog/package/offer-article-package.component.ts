import {Component, computed, forwardRef, inject, OnInit, signal} from '@angular/core';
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
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article, ArticleTexts} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';

/** How many articles "Add article" offers */
const OFFERED = 10;

/**
 * A name as the old auto-language showed it: the text in the admin's language after its code in brackets
 * (`[EN] Shirt`), else the text in the first language after that language's code; a plain text as it is
 */
export function nameWithCode(name: ArticleTexts | null | undefined, language: string): string {
  if (name == null) return '';
  if (typeof name !== 'object') return String(name);
  const code = (key: string) => key.split('_')[0].toUpperCase();
  if (name[language]) return `[${code(language)}] ${name[language]}`;
  const first = Object.keys(name)[0];
  return first ? `[${code(first)}] ${name[first]}` : 'Missing name translation';
}

/** The article's name in the admin's language, as the old list showed it; empty where it has none there */
function nameIn(name: ArticleTexts | null | undefined, language: string): string {
  if (name == null || typeof name !== 'object') return '';
  return name[language] ?? '';
}

/**
 * The Package tab of "Edit article", for an article of type `package`: the articles the package holds, by name.
 * "Add article" offers the shop's articles not archived, oldest first, those already held unselectable. Each change is
 * sent at once through the offers service's article call, with only the article's id, without a question or a notice;
 * the dialog's "Save" saves nothing here.
 */
@Component({
  selector: 'app-offer-article-package',
  templateUrl: './offer-article-package.component.html',
  styleUrl: './offer-article-package.component.scss',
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
    OffersTranslationPipe,
  ],
  providers: [
    OffersTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticlePackageComponent)},
  ],
})
export class OfferArticlePackageComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly articles = inject(ArticlesService);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  /** The tab's copy of the package's articles (`attributes.articles`) */
  private readonly held = signal<string[]>([...(this.context.article()?.attributes?.['articles'] ?? [])]);
  /** The package's articles, as their reads answer, each with its name in the admin's language */
  protected readonly rows = signal<Array<Article & {shownName: string}>>([]);
  /** What "Add article" found */
  private readonly found = signal<Article[]>([]);
  protected readonly options = computed(() => {
    const held = this.held();
    return this.found().map(article => ({
      id: article._id,
      label: nameWithCode(article.name, this.language),
      disabled: held.includes(article._id),
    }));
  });
  protected readonly chosen = signal<string | null>(null);
  protected readonly addPromise = signal<Promise<void> | null>(null);
  protected readonly columns: ColumnConfig[] = [
    {key: 'shownName', label: this.i18n.transform('name')},
    {key: 'actions', label: this.i18n.transform('action'), width: '96px', align: 'right', ellipsis: false},
  ];
  /** Searches can overlap while typing: only the latest one's answer counts */
  private searches = 0;

  ngOnInit(): void {
    void this.search();
    for (const articleId of this.held()) void this.list(articleId);
  }

  /** The dialog's "Save" saves nothing here: each change is sent at once */
  async save(): Promise<void> {}

  /** Typing in "Add article" searches the names in the admin's language */
  protected typed(text: string): void {
    void this.search(text);
  }

  protected choose(value: string | null): void {
    this.chosen.set(value);
  }

  protected add(): void {
    this.addPromise.set(this.addArticle());
  }

  /** Takes the article out at once: its row goes, its id leaves the tab's copy, then the backend drops it */
  protected async remove(row: Article): Promise<void> {
    const article = this.context.article();
    if (!article) return;
    this.rows.update(rows => rows.filter(listed => listed !== row));
    this.held.update(ids => {
      const index = ids.indexOf(row._id);
      return index === -1 ? ids : [...ids.slice(0, index), ...ids.slice(index + 1)];
    });
    this.keepHeld();
    await this.offers.updateArticle(article._id, {article: row._id, delete: true}).catch(() => undefined);
    await this.search();
  }

  private async addArticle(): Promise<void> {
    const article = this.context.article();
    const chosen = this.chosen();
    if (!article || !chosen) return;
    this.held.update(ids => [...ids, chosen]);
    this.keepHeld();
    await this.offers.updateArticle(article._id, {article: chosen}).catch(() => undefined);
    void this.list(chosen);
    this.chosen.set(null);
    await this.search();
  }

  /** The package's articles stay in the dialog's article, as saved, for when the tab is opened again */
  private keepHeld(): void {
    const held = this.held();
    this.context.article.update(article => article && {...article, attributes: {...article.attributes, articles: [...held]}});
  }

  /** Reads an article of the package and lists it; one that is not found is left out */
  private async list(articleId: string): Promise<void> {
    const result = await this.articles.get(articleId).catch(() => null);
    const listed = result?.payload;
    if (listed?._id) this.rows.update(rows => [...rows, {...listed, shownName: nameIn(listed.name, this.language)}]);
  }

  /** The first articles not archived, oldest first, whose name in the admin's language has the text */
  private async search(text?: string): Promise<void> {
    const search = ++this.searches;
    const result = await this.articles.fetch(0, OFFERED, {
      sort: {prop: 'created', dir: 'asc'},
      filter: [{property: 'name', fullText: true, language: this.language, term: text}],
      filters: {archived: false, type: null},
    }).catch(() => null);
    if (search !== this.searches) return;
    this.found.set(result?.payload?.items ?? []);
  }
}
