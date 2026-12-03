import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogService,
  IconComponent,
  SlideToggleComponent,
  SortState,
  TooltipDirective,
} from '../../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {loadVatRates} from '../../../articles/articles-shared';
import {ArticlesService} from '../../../articles/articles.service';
import {VatRate} from '../../../articles/articles.types';
import {listedName} from '../../../articles/listing/article-rows';
import {EditArticleDialogComponent, EditArticleDialogData} from '../../article-dialog/edit-article-dialog.component';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf, OFFERS_URL, textInLanguage} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {AddArticleDialogComponent, AddArticleDialogData} from './add-article-dialog.component';
import {CreateArticleDialogComponent, CreateArticleDialogData} from './create-article-dialog.component';
import {
  articleCopy,
  AvailabilityBar,
  availabilityBar,
  availableToday,
  EMPTY_BAR,
  inOfferOrder,
  moved,
  priceCell,
  storedOrder,
} from './offer-article-rows';
import {OfferArticle, OfferArticlesOptions, StockAvailability} from './offer-articles.types';
import {TransferAssetDialogComponent, TransferAssetDialogData} from './transfer-asset-dialog.component';

/** The width of a large dialog (the old modal's `lg`) */
const LARGE_DIALOG = '800px';
const NO_SORT: SortState = {prop: '', dir: ''};

/** A listed article with what its row shows */
export interface OfferArticleRow {
  _id: string;
  article: OfferArticle;
  type: string;
  /** The code of the title's language ("EN"), none for a title kept as one text or missing */
  nameCode: string | null;
  nameText: string;
  /** Struck through: the article is not public */
  struck: boolean;
  /** The first "Availability"; none until the availability is read */
  available: number | null;
  withdrawn: number | null;
  purchaseLimit: number | null;
  projectId: string;
  bar: AvailabilityBar;
  coupon: boolean;
  price: number | '';
  shortDescription: string;
}

/**
 * The Articles tab of an opened offer: its articles in the offer's order, or sorted by price or short description on
 * the backend, with today's availability and the gross price; moving them, opening one in "Edit article", creating,
 * adding, copying, transferring an asset and removing one from the offer.
 */
@Component({
  selector: 'app-offer-articles',
  templateUrl: './offer-articles.component.html',
  styleUrl: './offer-articles.component.scss',
  imports: [
    DataTableComponent,
    CellDefDirective,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    SlideToggleComponent,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class OfferArticlesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly articles = inject(ArticlesService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  private readonly language = this.juicebox.getLanguage();
  private readonly offerId = offerIdOf(this.route);

  /** "Copy" needs `create-article`, "Transfer" the assets role's `transfer`, "Remove" `updated` (as the old tab checked) */
  protected readonly canCopy = !!this.juicebox.hasPermission('offers:role#create-article');
  protected readonly canTransfer = !!this.juicebox.hasPermission('assets:role#transfer');
  protected readonly canRemove = !!this.juicebox.hasPermission('offers:role#updated');

  /** The offer as last read; one without a name where the backend answers without an offer */
  protected readonly offer = signal<Offer>({_id: this.offerId ?? '', name: ''});
  private readonly rates = signal<VatRate[]>([]);
  /** AMG's articles: "Project ID" in place of the availability columns */
  protected readonly amgArticles = signal(false);
  protected readonly showArchived = signal(false);
  protected readonly sort = signal<SortState>(NO_SORT);
  private readonly listed = signal<OfferArticle[]>([]);
  /** Today's availability of each article by its id, as it comes in; null where it can't be read */
  private readonly availability = signal<Record<string, StockAvailability | null>>({});

  protected readonly columns = computed<ColumnConfig[]>(() => {
    const label = (key: string) => String(this.i18n.transform(key));
    const amg = this.amgArticles();
    // The title alone takes what the other columns leave, so it stays the widest, as in the old table (300px at least)
    return [
      {key: 'index', label: label('Index'), width: '100px', ellipsis: false, resizable: false},
      {key: 'type', label: label('type'), width: '90px'},
      {key: 'title', label: label('title'), listRole: 'name'},
      ...(amg ? [] : [
        {key: 'available', label: label('availability'), width: '110px', align: 'right' as const},
        {key: 'withdrawn', label: label('withdrawn'), width: '110px', align: 'right' as const},
        {key: 'purchaseLimit', label: label('purchase_limit'), width: '100px', align: 'right' as const},
      ]),
      ...(amg ? [{key: 'projectId', label: label('project_id'), width: '120px'}] : []),
      {key: 'bar', label: label('balance'), width: '140px', ellipsis: false},
      {key: 'price', label: label('price'), width: '80px', align: 'right' as const, sortable: true},
      {key: 'shortDescription', label: label('short_description'), width: '160px', sortable: true},
      {key: 'actions', label: label('action'), width: '140px', align: 'right' as const, ellipsis: false},
    ];
  });

  protected readonly rows = computed<OfferArticleRow[]>(() => {
    const rates = this.rates();
    const figures = this.availability();
    const missing = String(this.i18n.transform('missing_name_translation'));
    return this.listed().map(article => {
      const name = listedName(article.title, this.language);
      const read = Object.prototype.hasOwnProperty.call(figures, article._id);
      const availability = figures[article._id] ?? null;
      return {
        _id: article._id,
        article,
        type: article.type ?? '',
        nameCode: name && !name.missing ? name.code : null,
        nameText: !name ? '' : name.missing ? missing : name.text,
        struck: !article.public,
        available: read ? availableToday(article, availability) : null,
        withdrawn: availability?.withdrawn ?? null,
        purchaseLimit: availability?.purchaseLimit ?? null,
        projectId: article.attributes?.['projectId'] ?? '',
        bar: read ? availabilityBar(article.type, availability) : EMPTY_BAR,
        coupon: article.type === 'coupon',
        price: priceCell(article.price, rates),
        shortDescription: textInLanguage(article.shortDescription, this.language),
      };
    });
  });

  /** Counts the readings of the list, so a slower older answer can't replace a newer one */
  private request = 0;
  /** The moves, stored one after another */
  private moving: Promise<void> = Promise.resolve();
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    // "Create" and "Add" stand above the list, off without `create-article`
    this.juicebox.setActionButtons([
      {title: this.i18n.transform('create'), type: 'btn-primary', permissions: 'offers:role#create-article', callback: () => this.create()},
      {title: this.i18n.transform('add'), type: 'btn-primary', permissions: 'offers:role#create-article', callback: () => this.add()},
    ]);
    await this.load();
  }

  /** "Show archived": the list again, with the offer's archived articles while it is on */
  protected setShowArchived(value: boolean): void {
    this.showArchived.set(value);
    void this.fetch();
  }

  /** "Price" and "Short description" read the list again, sorted on the backend */
  protected onSort(sort: SortState): void {
    this.sort.set(sort);
    void this.fetch();
  }

  /**
   * A click on a row opens "Edit article", near the top as the old modal was, so its tabs stay in place while the tabs
   * change its height; closing it in any way reads the list again
   */
  protected open(row: OfferArticleRow): void {
    const data: EditArticleDialogData = {articleId: row._id, offer: this.offer()};
    this.dialog.open(EditArticleDialogComponent, {data, width: LARGE_DIALOG, disableClose: true, position: 'top'})
      .closed.subscribe(() => void this.fetch());
  }

  /** "Create": the articles module's form; a click outside and Escape don't close it. Closed, the list is read again */
  protected create(): void {
    const data: CreateArticleDialogData = {offer: this.offer()};
    this.dialog.open(CreateArticleDialogComponent, {data, width: LARGE_DIALOG, disableClose: true, closeOnEscape: false})
      .closed.subscribe(() => void this.fetch());
  }

  /** "Add": existing articles; a click outside and Escape don't close it. Added, the list is read again */
  protected add(): void {
    const data: AddArticleDialogData = {offer: this.offer()};
    this.dialog.open<AddArticleDialogComponent, AddArticleDialogData, boolean>(AddArticleDialogComponent,
      {data, disableClose: true, closeOnEscape: false})
      .closed.subscribe(added => {
        if (added) void this.fetch();
      });
  }

  /**
   * An arrow moves the article a place up or down (the first up to the end, the last down to the top). The listed
   * articles take their new order in the places they held in the offer's `articles`; then the offer is read again.
   */
  protected move(row: OfferArticleRow, direction: 'up' | 'down'): void {
    // As the old tab, whose list always stood in the offer's order: a move works on that order, and a sort shown is
    // dropped first, so a sorted order never becomes the offer's
    const sorted = !!this.sort().prop;
    if (sorted) this.sort.set(NO_SORT);
    const listed = sorted ? inOfferOrder(this.listed(), this.offer().articles) : this.listed();
    const next = moved(listed, listed.findIndex(article => article._id === row._id), direction);
    this.listed.set(next);
    const ids = next.map(article => article._id);
    this.moving = this.moving.then(() => this.storeOrder(ids)).catch(() => undefined);
  }

  /**
   * "Copy": a new article from the row, changed with its texts and `public`, added to the offer. A refusal shows the
   * backend's error and the list is not read again.
   */
  protected async copy(row: OfferArticleRow): Promise<void> {
    const offerId = this.offerId;
    if (!offerId) return;
    const copy = articleCopy(row.article, this.language, text => this.juicebox.slugify(text), row.available);
    const created = await this.articles.create(copy.create, this.language).catch(() => null);
    if (!created?.success || !created.payload) {
      this.juicebox.showToast('error', created?.error ?? '');
      return;
    }
    const changed = await this.articles.put(created.payload._id, copy.update).catch(() => null);
    if (!changed?.success) {
      this.juicebox.showToast('error', changed?.error ?? '');
      return;
    }
    const added = await this.offers.addArticle(offerId, created.payload._id).catch(() => null);
    if (!added?.success) {
      this.juicebox.showToast('error', added?.error ?? '');
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('article_copied'));
    await this.fetch();
  }

  /** "Transfer": some of the article's asset from the offer's first wallet; closed in any way, the list is read again */
  protected transfer(row: OfferArticleRow): void {
    const asset = row.article.attributes?.['asset'];
    const data: TransferAssetDialogData = {
      assetId: asset && typeof asset === 'object' ? asset['_id'] : asset || undefined,
      maxAmount: row.article.stocks?.[0]?.quantity,
      originAddress: this.offer().wallets?.[0]?.address,
    };
    this.dialog.open(TransferAssetDialogComponent, {data, disableClose: true})
      .closed.subscribe(() => void this.fetch());
  }

  /** "Remove" asks first; "Ok" takes the article out of the offer and the tab is read again as on opening */
  protected remove(row: OfferArticleRow): void {
    const offerId = this.offerId;
    if (!offerId) return;
    const data: ConfirmationDialogData = {
      action: this.i18n.transform('remove_from_offer'),
      subject: this.autoLanguage.transform(row.article.title ?? ''),
    };
    this.dialog.open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {data})
      .closed.subscribe(async confirmed => {
        if (!confirmed) return;
        const result = await this.offers.removeArticleFromOffer(offerId, row._id).catch(() => null);
        if (!result?.success) {
          this.juicebox.showToast('warning', this.i18n.transform(result?.error));
          return;
        }
        this.juicebox.showToast('success', this.i18n.transform(result.payload));
        await this.load();
      });
  }

  /**
   * As on opening: the offer, the VAT rates and the list (unsorted, "Show archived" as it stands), the breadcrumb with
   * the offer's name and the `juicecommerce:articles` configuration
   */
  private async load(): Promise<void> {
    this.sort.set(NO_SORT);
    const [offer, rates] = await Promise.all([
      this.offerId ? this.offers.get(this.offerId).catch(() => null) : Promise.resolve(null),
      loadVatRates(this.configuration).catch(() => [] as VatRate[]),
    ]);
    if (this.destroyed) return;
    this.offer.set(offer?._id ? offer : {_id: this.offerId ?? '', name: ''});
    this.rates.set(rates);
    void this.fetch();
    this.juicebox.navigationEvent({
      location: this.i18n.transform('offer'),
      subject: offer?._id ? textInLanguage(offer.name, this.language) : '',
      link: OFFERS_URL,
    });
    const config = await this.configuration.getByKey('juicecommerce:articles').catch(() => null);
    const options: OfferArticlesOptions | undefined = config?.success ? config.payload?.options : undefined;
    this.amgArticles.set(!!options?.amg_articles);
  }

  /**
   * The offer's articles, archived or not as the switch says, in the offer's order unless a column is sorted; then
   * each one's availability for today, from and to today's date at midnight UTC
   */
  private async fetch(): Promise<void> {
    const offerId = this.offerId;
    if (!offerId) return;
    const request = ++this.request;
    const sort = this.sort();
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const daterange = {from: today, to: today};
    const options: Record<string, unknown> = {
      filters: {archived: this.showArchived()},
      requestVolume: daterange,
      ...(sort.prop ? {sort: {prop: this.sortProp(sort.prop), dir: sort.dir}, language: this.language} : {}),
    };
    const result = await this.offers.fetchArticles(offerId, options).catch(() => null);
    if (request !== this.request || this.destroyed) return;
    const items: OfferArticle[] = Array.isArray(result) ? result : [];
    this.availability.set({});
    this.listed.set(sort.prop ? items : inOfferOrder(items, this.offer().articles));
    for (const article of items) {
      this.offers.getArticleAvailability(article._id, daterange)
        .then(answer => answer?.success ? answer.payload as StockAvailability ?? null : null)
        .catch(() => null)
        .then(availability => {
          if (request !== this.request) return;
          this.availability.update(read => ({...read, [article._id]: availability}));
        });
    }
  }

  /** The backend's field a column sorts by: the first price's net, the short description in the admin's language */
  private sortProp(column: string): string {
    return column === 'price' ? 'prices.0.net' : `shortDescription.${this.language}`;
  }

  /** Stores the new order in the offer's `articles` (read anew, so articles added since are kept) and reads it again */
  private async storeOrder(listed: string[]): Promise<void> {
    const offerId = this.offerId;
    if (!offerId) return;
    const current = await this.offers.get(offerId);
    await this.offers.updateOffer(offerId, {articles: storedOrder(current?._id ? current.articles : this.offer().articles, listed)});
    const offer = await this.offers.get(offerId);
    if (offer?._id && !this.destroyed) this.offer.set(offer);
  }
}
