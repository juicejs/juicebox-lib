import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  HeaderDefDirective,
  PageEvent,
  SortState,
} from '../../../../../ui-components';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {
  CharacteristicFilter,
  CharacteristicRow,
  characteristicRowsOf,
  filterCharacteristics,
  sortCharacteristics,
} from './characteristic-rows';

/** The rows' order until a header is clicked */
const NAME_DESCENDING: SortState = {prop: 'name', dir: 'desc'};

/**
 * Carl Stahl's Characteristics tab: the characteristics of the article's properties, read only, in the admin's
 * language, filtered by the columns' headers, sorted by name descending at first, 10 to a page.
 */
@Component({
  selector: 'app-article-characteristics',
  templateUrl: './article-characteristics.component.html',
  styleUrl: './article-characteristics.component.scss',
  imports: [DataTableComponent, CellDefDirective, HeaderDefDirective, ArticlesTranslationPipe],
  providers: [ArticlesTranslationPipe],
})
export class ArticleCharacteristicsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  private readonly characteristics = signal<CharacteristicRow[]>([]);
  private readonly filter = signal<CharacteristicFilter>({ref: '', name: '', value: ''});
  /** No header shows a sort at first, as in the old tab; the rows are by name descending until one is chosen */
  protected readonly sort = signal<SortState>({prop: '', dir: ''});
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly pageSizes = [10, 20, 30, 50];
  protected readonly rows = computed(() =>
    sortCharacteristics(filterCharacteristics(this.characteristics(), this.filter()), this.sort().prop ? this.sort() : NAME_DESCENDING));
  protected readonly pageRows = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.rows().slice(start, start + this.pageSize());
  });
  protected readonly columns: ColumnConfig[] = [
    {key: 'ref', label: String(this.i18n.transform('characteristic')), width: '42%', sortable: true},
    {key: 'name', label: String(this.i18n.transform('name_filter')), sortable: true},
    {key: 'value', label: String(this.i18n.transform('value')), sortable: true},
  ];

  ngOnInit(): void {
    void this.load();
  }

  /** What is typed in a column's filter; the list goes back to its first page */
  protected search(prop: keyof CharacteristicFilter, event: Event): void {
    const term = (event.target as HTMLInputElement).value;
    this.pageIndex.set(0);
    this.filter.update(filter => ({...filter, [prop]: term}));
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
    this.characteristics.set(characteristicRowsOf(article, this.juicebox.getLanguage(), this.autoLanguage));
    this.juicebox.navigationEvent({
      location: `${this.i18n.transform('articles')} ${this.i18n.transform('characteristics')} - `,
      subject: this.autoLanguage.transform(article.name),
      link: ARTICLES_URL,
    });
  }
}
