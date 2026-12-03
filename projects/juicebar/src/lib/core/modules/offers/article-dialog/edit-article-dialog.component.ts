import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {Component, computed, inject, OnInit, signal, viewChild} from '@angular/core';
import {
  ButtonComponent,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  TabComponent,
  TabsComponent,
} from '../../../../ui-components';
import {PromiseButtonDirective} from '../../../shared/directives/PromiseButton';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {Article} from '../../articles/articles.types';
import {OffersTranslationPipe} from '../i18n/offers.translation';
import {Offer} from '../offers.types';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogContext, ArticleDialogTab} from './article-dialog-tab';
import {OfferArticleAttributesComponent} from './attributes/offer-article-attributes.component';
import {OfferArticleAvailabilityComponent} from './availability/offer-article-availability.component';
import {OfferArticleBookingComponent} from './booking/offer-article-booking.component';
import {OfferArticleDescriptionComponent} from './description/offer-article-description.component';
import {OfferArticleDetailsComponent} from './details/offer-article-details.component';
import {EditArticleDialogService} from './edit-article-dialog.service';
import {OfferArticleHardticketComponent} from './hardticket/offer-article-hardticket.component';
import {OfferArticleMediaComponent} from './media/offer-article-media.component';
import {OfferArticlePackageComponent} from './package/offer-article-package.component';
import {OfferArticleRelatedArticlesComponent} from './related-articles/offer-article-related-articles.component';
import {OfferArticleScheduleComponent} from './schedule/offer-article-schedule.component';
import {OfferArticleStocksComponent} from './stocks/offer-article-stocks.component';
import {OfferArticleVisitorsComponent} from './visitors/offer-article-visitors.component';

/** What the Articles tab gives the dialog: the article clicked and its offer */
export interface EditArticleDialogData {
  articleId: string;
  offer: Offer;
}

/** The dialog's tabs */
export type ArticleTabKey = 'details' | 'description' | 'attributes' | 'media' | 'stocks' | 'availability' | 'schedule'
  | 'booking' | 'package' | 'visitors' | 'hardticket' | 'related_articles';

interface ArticleTab {
  key: ArticleTabKey;
  label: string;
}

/** How long "Save" spins, as the old dialog's did */
const SAVE_SPIN_MS = 1000;
/** The tabs with "Close" and no "Save" */
const CLOSE_ONLY: ArticleTabKey[] = ['media', 'schedule'];

/**
 * "Edit article": the offer's article, read through the offers service, on tabs as its type, the
 * `related_articles` option and the staff member's permissions decide. The tabs share the article read on opening
 * (`ARTICLE_DIALOG_CONTEXT`); each tab's content is made anew when it is opened. The footer's "Save" asks the open tab
 * to save (`ArticleDialogTab`), spinning for a second; Booking shows no footer, Media and Schedule only "Close".
 */
@Component({
  selector: 'app-edit-article-dialog',
  templateUrl: './edit-article-dialog.component.html',
  styleUrl: './edit-article-dialog.component.scss',
  imports: [
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    TabsComponent,
    TabComponent,
    ButtonComponent,
    PromiseButtonDirective,
    OffersTranslationPipe,
    OfferArticleDetailsComponent,
    OfferArticleDescriptionComponent,
    OfferArticleAttributesComponent,
    OfferArticleMediaComponent,
    OfferArticleStocksComponent,
    OfferArticleAvailabilityComponent,
    OfferArticleScheduleComponent,
    OfferArticleBookingComponent,
    OfferArticlePackageComponent,
    OfferArticleVisitorsComponent,
    OfferArticleHardticketComponent,
    OfferArticleRelatedArticlesComponent,
  ],
  providers: [
    OffersTranslationPipe,
    {
      provide: ARTICLE_DIALOG_CONTEXT,
      useFactory: (): ArticleDialogContext => ({
        article: signal<Article | null>(null),
        offer: inject<EditArticleDialogData>(DIALOG_DATA).offer,
      }),
    },
  ],
})
export class EditArticleDialogComponent implements OnInit {
  private readonly service = inject(EditArticleDialogService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialogRef = inject(DialogRef);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly data: EditArticleDialogData = inject(DIALOG_DATA);
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  /** The open tab, which saves what it shows */
  private readonly openTab = viewChild(ArticleDialogTab);

  /** The article the tabs share; the tabs show once it is read */
  protected readonly article = this.context.article;
  private readonly relatedArticles = signal(false);
  /** The permission the Availability tab needs, read once */
  private readonly availabilityShown = !!this.juicebox.hasPermission('articles:role#availability');

  protected readonly tabs = computed<ArticleTab[]>(() => {
    const type = this.article()?.type;
    const label = (key: string) => String(this.i18n.transform(key));
    const tabs: Array<[ArticleTabKey, string, boolean]> = [
      ['details', 'details', true],
      ['description', 'description', true],
      ['attributes', 'attributes', true],
      ['media', 'media', true],
      ['stocks', 'stocks', true],
      ['availability', 'availability', this.availabilityShown],
      ['schedule', 'schedule', type === 'schedule'],
      ['booking', 'booking', type === 'calendar'],
      ['package', 'package', type === 'package'],
      ['visitors', 'visitors', true],
      ['hardticket', 'hardticket', true],
      ['related_articles', 'related_articles', this.relatedArticles() && type === 'event'],
    ];
    return tabs.filter(([, , shown]) => shown).map(([key, text]) => ({key, label: label(text)}));
  });
  protected readonly selectedIndex = signal(0);
  /** The open tab; Details until the tabs show */
  protected readonly activeKey = computed<ArticleTabKey>(() => this.tabs()[this.selectedIndex()]?.key ?? 'details');
  protected readonly activeLabel = computed(() => this.tabs()[this.selectedIndex()]?.label ?? '');
  protected readonly footerShown = computed(() => this.activeKey() !== 'booking');
  protected readonly saveShown = computed(() => !CLOSE_ONLY.includes(this.activeKey()));
  /** Off while the open tab says so (Hardticket while its form is not valid) */
  protected readonly saveDisabled = computed(() => !!this.openTab()?.saveDisabled?.());
  protected readonly savePromise = signal<Promise<void> | null>(null);

  async ngOnInit(): Promise<void> {
    await Promise.all([this.readArticle(), this.readOptions()]);
  }

  /** "Save" spins for a second and asks the open tab to save, without waiting for it; it never fails */
  protected save(): void {
    this.savePromise.set(new Promise<void>(resolve => setTimeout(resolve, SAVE_SPIN_MS)));
    const tab = this.openTab();
    if (!this.article() || !tab) return;
    Promise.resolve().then(() => tab.save()).catch(() => undefined);
  }

  protected close(): void {
    this.dialogRef.close();
  }

  /** The article as the backend stores it, with an empty short description and price list where it has none */
  private async readArticle(): Promise<void> {
    const article = await this.service.getArticle(this.data.articleId).catch(() => null);
    if (!article?._id) return;
    this.article.set({
      ...article,
      shortDescription: article.shortDescription || {},
      prices: article.prices || [],
      offer_id: this.data.offer._id,
    });
  }

  /** The `juicecommerce:articles` configuration's `related_articles` option */
  private async readOptions(): Promise<void> {
    const config = await this.configuration.getByKey('juicecommerce:articles').catch(() => null);
    this.relatedArticles.set(!!(config?.success && config.payload?.options?.related_articles));
  }
}
