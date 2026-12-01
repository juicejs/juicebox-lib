import {Component, computed, inject, OnDestroy, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, NavigationEnd, Router, RouterOutlet} from '@angular/router';
import {filter} from 'rxjs';
import {TabComponent, TabsComponent} from '../../../../ui-components';
import {AutoLanguagePipe} from '../../../shared/pipes/auto-language.pipe';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {ARTICLES_URL, loadArticlesOptions} from '../articles-shared';
import {ArticlesService} from '../articles.service';
import {Article} from '../articles.types';
import {ArticlesTranslationPipe} from '../i18n/articles.translation';

interface ArticleTab {
  route: string;
  label: string;
  disabled?: boolean;
}

/**
 * An opened article: its tabs, as the `CSconfig` option, the article's type and the staff member's permissions decide,
 * and the open tab, under the article's name as the page's header. It opens on Details. Each tab reads the article
 * again for itself.
 */
@Component({
  selector: 'app-article-details',
  templateUrl: './article-details.component.html',
  styleUrl: './article-details.component.scss',
  imports: [RouterOutlet, TabsComponent, TabComponent],
  providers: [ArticlesTranslationPipe],
})
export class ArticleDetailsComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly juicebox = inject(JuiceboxService);
  private readonly articles = inject(ArticlesService);
  private readonly configuration = inject(ConfigurationService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  /** The article shown; its tabs are created anew for another one */
  protected readonly articleId = signal<string | null>(null);
  private readonly article = signal<Article | null>(null);
  private readonly carlStahl = signal(false);
  protected readonly selectedTabIndex = signal(0);
  private request = 0;
  /** The permissions the tabs depend on, read once (they are not signals) */
  private readonly seoRead = !!this.juicebox.hasPermission('seo:role#read');
  private readonly availabilityShown = !!this.juicebox.hasPermission('articles:role#availability');

  protected readonly tabs = computed<ArticleTab[]>(() => {
    const cs = this.carlStahl();
    const type = this.article()?.type;
    const tabs: ArticleTab[] = [
      {route: 'details-article', label: 'details'},
      {route: 'prices-article', label: 'prices'},
      {route: 'attributes-article', label: 'attributes'},
      {route: 'description-article', label: 'description'},
      ...(cs ? [{route: 'seo-article', label: 'seo', disabled: !this.seoRead}] : []),
      ...(cs ? [{route: 'documents-article', label: 'documents'}] : []),
      {route: 'media-article', label: 'media'},
      {route: 'stocks-article', label: 'stocks'},
      ...(this.availabilityShown ? [{route: 'availability-article', label: 'availability'}] : []),
      ...(type === 'schedule' ? [{route: 'schedule-article', label: 'schedule'}] : []),
      ...(type === 'package' ? [{route: 'package-article', label: 'package'}] : []),
      ...(!cs ? [{route: 'hardtickets-article', label: 'hardticket'}] : []),
      ...(cs ? [{route: 'deliverytime-article', label: 'delivery_time'}] : []),
      ...(cs ? [{route: 'characteristics-article', label: 'characteristics'}] : []),
      ...(cs ? [{route: 'redirects-article', label: 'redirects'}] : []),
    ];
    return tabs.map(tab => ({...tab, label: String(this.i18n.transform(tab.label))}));
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const id = params.get('id');
      this.articleId.set(id);
      if (id) void this.load(id);
    });
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.syncTab());
    this.syncTab();
  }

  protected onTabChange(index: number): void {
    const tab = this.tabs()[index];
    if (tab && !tab.disabled) void this.router.navigate([tab.route], {relativeTo: this.route});
  }

  /** The `CSconfig` option and the article; where the article can't be read, the tabs show without Schedule and Package */
  private async load(id: string): Promise<void> {
    const request = ++this.request;
    const [options, result] = await Promise.all([loadArticlesOptions(this.configuration), this.articles.get(id)]);
    if (request !== this.request) return;
    this.carlStahl.set(!!options.CSconfig);
    const article = result?.success ? result.payload ?? null : null;
    this.article.set(article);
    this.syncTab();
    // The article's name over its page, as the other modules' records have theirs
    this.juicebox.setPageHeader(article
      ? {scope: `${ARTICLES_URL}/details/${article._id}`, title: String(this.autoLanguage.transform(article.name))}
      : null);
  }

  ngOnDestroy(): void {
    // A late answer sets no header once the page is gone
    this.request++;
    this.juicebox.setPageHeader(null);
  }

  /** The tab of the route shown, also when it was opened by its address */
  private syncTab(): void {
    const segment = this.route.snapshot.firstChild?.url[0]?.path;
    const index = this.tabs().findIndex(tab => tab.route === segment);
    if (index !== -1) this.selectedTabIndex.set(index);
  }
}
