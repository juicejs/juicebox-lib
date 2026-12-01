import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {Router, RouterLink} from '@angular/router';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  CompactRowDefDirective,
  DataTableComponent,
  DialogService,
  FormFieldComponent,
  HeaderDefDirective,
  IconComponent,
  LabelComponent,
  OptionComponent,
  PageEvent,
  SelectComponent,
  SlideToggleComponent,
  SortState,
  TooltipDirective,
  ViewportService,
} from '../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {injectListingPane, injectListingState} from '../../../shared/components/listing-pane/listing-pane';
import {DebounceKeyupDirective} from '../../../shared/directives/debounce/debounce-keyup.directive';
import {ChannelService, MappedChannel} from '../../../shared/services/channel.service';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {ARTICLES_URL, loadVatRates} from '../articles-shared';
import {ArticlesService} from '../articles.service';
import {Article, ArticlesOptions, ArticleSearchTerm, ArticleType, VatRate} from '../articles.types';
import {ArticlesTranslationPipe} from '../i18n/articles.translation';
import {ArticleOffersService, ListedOffer} from './article-offers.service';
import {
  articleCopy,
  DayAvailability,
  availableQuantity,
  grossPrice,
  listedName,
  missesTranslation,
  offerName,
  offerNames,
  offersOf,
  stockQuantity,
  textIn,
} from './article-rows';
import {ARTICLES_LISTING_STATE} from './articles-listing.state';

const DETAILS_URL = `${ARTICLES_URL}/details`;
const CREATE_URL = `${ARTICLES_URL}/article-wizard`;
const OFFERS_URL = '/main/offers/details';
const DEFAULT_SORT: SortState = {prop: 'created', dir: 'desc'};
/** The browser's key for the filters chosen, as the old listing kept them */
const KEPT_FILTERS_KEY = 'filters';
/** The offers whose articles the Events column shows */
const OFFERS_LIMIT = 50;

/** The field each sorting column sorts by on the backend */
const SORT_PROPS: Record<string, string> = {
  name: 'name',
  sapId: 'attributes.sapId',
  channel: 'attributes.channel',
  status: 'active',
  public: 'public',
  type: 'type',
};

/** A channel the staff member may read, as the old listing kept it */
interface ListedChannel {
  key: string;
  code: string;
}

/** The type chosen, as the old listing kept it (its configuration, or an empty name once cleared) */
type ChosenType = Partial<ArticleType> & {name: string};

/** What the browser keeps of the filters (`localStorage`, key `filters`), in the old listing's shape */
interface KeptFilters {
  selectedChannels?: ListedChannel[];
  selectedType?: ChosenType;
  showInactive?: boolean;
  showPrivate?: boolean;
  showArchived?: boolean;
}

/** What the listing comes back to from an article: the page, its size, the sort and the header filters */
interface ListingState {
  page: number;
  pageSize: number;
  sort: SortState;
  filter: ArticleSearchTerm[];
  events: string;
}

/** A listed article with what its row shows */
interface ArticleRow {
  _id: string;
  article: Article;
  nameCode: string | null;
  nameText: string;
  /** The name with its language's code, for the compact list and the buttons' names */
  nameLabel: string;
  sapId: string;
  type: string;
  quantity: number | null;
  price: string;
  channelCode: string;
  active: boolean;
  public: boolean | undefined;
  events: Array<{id: string; name: string}>;
  warnTranslation: boolean;
  warnNoCategory: boolean;
  /** With `filterChannel`, only where the staff member may create in the article's channel */
  copyShown: boolean;
}

/**
 * The articles of the staff member's organisation, newest first, with the old listing's columns and filters: name,
 * SAP-ID and events in the headers; type, channels and the archived, inactive and private switches above the table.
 * The channels, the type and the switches are kept in the browser. "Create" opens the create page; each row copies or
 * deletes its article, and a click opens it. Next to an open article it is the compact list.
 */
@Component({
  selector: 'app-articles-listing',
  templateUrl: './articles-listing.component.html',
  styleUrl: './articles-listing.component.scss',
  imports: [
    RouterLink,
    DataTableComponent,
    CellDefDirective,
    HeaderDefDirective,
    CompactRowDefDirective,
    FormFieldComponent,
    LabelComponent,
    SelectComponent,
    OptionComponent,
    SlideToggleComponent,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    DebounceKeyupDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticlesListingComponent implements OnInit {
  /** Set when this is the compact list next to an open article, not the page itself */
  protected readonly pane = injectListingPane();
  private readonly listingState = injectListingState<ListingState>(ARTICLES_LISTING_STATE);
  private readonly service = inject(ArticlesService);
  private readonly offersService = inject(ArticleOffersService);
  private readonly configuration = inject(ConfigurationService);
  private readonly channelService = inject(ChannelService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  /** On a phone the header templates stand above the rows as filters; the headers' hints stay out */
  protected readonly phone = inject(ViewportService).phone;

  protected readonly detailsUrl = DETAILS_URL;
  protected readonly offersUrl = OFFERS_URL;
  protected readonly pageSizeOptions = [10, 20, 30, 50];
  protected readonly canCopy = !!this.juicebox.hasPermission('articles:role#updated|update');
  protected readonly canDelete = !!this.juicebox.hasPermission('articles:role#delete');

  /** The `juicecommerce:articles` configuration's options; null without the configuration */
  private readonly options = signal<ArticlesOptions | null>(null);
  /** The `amgshop` configuration is there: AMG's events */
  protected readonly amgShop = signal(false);
  protected readonly carlStahl = computed(() => !!this.options()?.CSconfig);
  protected readonly filterChannel = computed(() => !!this.options()?.filterChannel);
  protected readonly filterArchived = computed(() => !!this.options()?.filterArchived);
  /** "Create" and the copy buttons: with the configuration, unless `disableArticleCreation` */
  protected readonly creation = computed(() => !!this.options() && !this.options()!.disableArticleCreation);
  protected readonly types = computed<ArticleType[]>(() => this.options()?.types ?? []);
  /** The types whose name contains what is typed in the Type filter */
  protected readonly typeOptions = computed(() => {
    const typed = this.typeSearch().toLowerCase();
    return typed ? this.types().filter(type => String(type.name ?? '').toLowerCase().includes(typed)) : this.types();
  });
  protected readonly typeSearch = signal('');

  /** The channels the staff member may read, with `filterChannel` */
  protected readonly channels = signal<ListedChannel[]>([]);
  /** Every configured channel, for its country code and currency */
  private readonly channelsByKey = signal(new Map<string, MappedChannel>());
  private readonly vatRates = signal<VatRate[]>([]);

  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly sort = signal<SortState>(DEFAULT_SORT);
  protected readonly count = signal(0);
  /** The header filters' terms (name, SAP-ID), in the order they were typed, as the backend takes them */
  private readonly filter = signal<ArticleSearchTerm[]>([]);
  protected readonly typedName = computed(() => this.typedTerm('name'));
  protected readonly typedSapId = computed(() => this.typedTerm('attributes.sapId'));
  /** The Events header's text: it filters the rows of the page only */
  protected readonly eventsTerm = signal('');

  protected readonly selectedType = signal<ChosenType>({name: '', title: ''});
  protected readonly selectedChannels = signal<ListedChannel[]>([]);
  protected readonly selectedChannelKeys = computed(() => this.selectedChannels().map(channel => channel.key));
  protected readonly showArchived = signal(false);
  protected readonly showInactive = signal(false);
  protected readonly showPrivate = signal(false);

  private readonly articles = signal<Article[]>([]);
  /** With `filterChannel`, the listed articles in whose channel the staff member may create */
  private readonly creatable = signal(new Set<string>());
  /**
   * Today's availability of each article, by its id, as it comes in. Kept apart from the rows, so an answer shows in its
   * cell without the rows being built again
   */
  protected readonly availableById = signal<Record<string, number | null>>({});
  private readonly offers = signal<ListedOffer[]>([]);

  protected readonly columns = computed<ColumnConfig[]>(() => {
    const label = (key: string) => String(this.i18n.transform(key));
    const options = this.options();
    const channels = this.filterChannel();
    const amg = this.amgShop();
    // Without the configuration there is no availability and the quantity shows without its hint, only without amgshop
    const removeAvailability = options ? !!options.removeAvailability : true;
    const removeQuantity = options ? !!options.removeQuantity : true;
    const quantity = !removeQuantity || (!channels && !amg);
    return [
      {key: 'name', label: label('name'), sortable: true},
      ...(this.carlStahl() ? [{key: 'sapId', label: label('sap_id'), width: '140px', sortable: true}] : []),
      ...(removeAvailability ? [] : [{key: 'availability', label: label('availability'), width: '110px', align: 'right' as const}]),
      ...(quantity ? [{key: 'quantity', label: label('quantity'), width: '110px', align: 'right' as const}] : []),
      ...(channels ? [
        {key: 'channel', label: label('channel_column'), width: '100px', sortable: true},
        {key: 'status', label: label('status'), width: '96px', sortable: true, align: 'center' as const, ellipsis: false},
        {key: 'public', label: label('public_column'), width: '96px', sortable: true, align: 'center' as const, ellipsis: false},
      ] : []),
      {key: 'type', label: label('type'), width: '120px', sortable: true},
      {key: 'price', label: label('price'), width: '120px', align: 'right' as const},
      ...(amg ? [{key: 'events', label: label('events'), width: '200px', ellipsis: false}] : []),
      {key: 'actions', label: label('action'), width: '136px', align: 'right' as const, ellipsis: false},
    ];
  });
  protected readonly compactColumns: ColumnConfig[] = [{key: 'name', label: String(this.i18n.transform('name'))}];
  /** The Quantity header's hint, only without `removeQuantity` */
  protected readonly quantityHint = computed(() => !!this.options() && !this.options()!.removeQuantity);

  protected readonly rows = computed<ArticleRow[]>(() => {
    const rates = this.vatRates();
    const channels = this.channelsByKey();
    const offers = this.offers();
    const filterChannel = this.filterChannel();
    const carlStahl = this.carlStahl();
    const publicStatus = !!this.options()?.showPublicStatus;
    const creation = this.creation();
    const creatable = this.creatable();
    const missing = String(this.i18n.transform('missing_translation'));
    const rows = this.articles().map((article): ArticleRow => {
      const name = listedName(article.name, this.language);
      const nameText = name?.missing ? missing : name?.text ?? '';
      const channel = channels.get(article.attributes?.['channel']);
      const gross = grossPrice(article, rates);
      const currency = filterChannel ? channel?.currency?.toUpperCase() ?? '' : '';
      return {
        _id: article._id,
        article,
        nameCode: name?.code ?? null,
        nameText,
        nameLabel: name?.code ? `[${name.code}] ${nameText}` : nameText,
        sapId: article.attributes?.['sapId'] ?? '',
        type: article.type ?? 'product',
        quantity: stockQuantity(article),
        price: article.prices?.[0] ? `${gross ?? ''} ${currency}`.trim() : '',
        channelCode: channel?.code ?? '',
        active: !!article.active,
        public: article.public,
        events: offersOf(article, offers).map(offer => ({id: offer._id, name: offerName(offer, this.language)})),
        warnTranslation: publicStatus && missesTranslation(article),
        warnNoCategory: carlStahl && !article.categories?.length,
        copyShown: creation && (!filterChannel || creatable.has(article._id)),
      };
    });
    // The Events header filters the page's rows by the names of their offers, in any language
    const term = this.eventsTerm().toLowerCase();
    if (!term) return rows;
    return rows.filter(row => offersOf(row.article, offers)
      .some(offer => offerNames(offer).some(text => text.toLowerCase().includes(term))));
  });

  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;
  /** Set once the listing is gone, so a late answer adds no page action to the next page */
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    this.restoreKeptFilters();
    const restored = this.listingState.restore();
    if (restored) this.restore(restored);
    if (!this.pane) {
      this.juicebox.navigationEvent({
        location: this.i18n.transform('articles'),
        subject: this.i18n.transform('listing'),
        link: ARTICLES_URL,
      });
    }
    await this.loadConfiguration();
    if (this.destroyed) return;
    if (!this.pane && this.creation()) {
      this.juicebox.setActionButtons([{
        title: this.i18n.transform('create'),
        type: 'btn-primary',
        icon: 'add',
        callback: () => this.router.navigateByUrl(CREATE_URL),
      }]);
    }
    await this.fetch();
  }

  protected onPage(event: PageEvent): void {
    if (event.pageSize !== this.pageSize()) {
      this.pageSize.set(event.pageSize);
      this.page.set(1);
    } else {
      this.page.set(event.pageIndex + 1);
    }
    void this.fetch();
  }

  /** Sorting reads the listing again on the page it is on */
  protected onSort(sort: SortState): void {
    this.sort.set(sort.dir ? sort : DEFAULT_SORT);
    void this.fetch();
  }

  /**
   * A header filter (name, SAP-ID) lists from the first page. Without `filterChannel` an emptied field drops its term,
   * and emptying a field that filters nothing reads nothing; with it the term is sent, empty too.
   */
  protected search(property: string, term: string): void {
    const language = property === 'name' ? this.language : false;
    const current = this.filter();
    const index = current.findIndex(item => item.property === property);
    if (this.filterChannel()) {
      this.filter.set([...current.filter(item => item.property !== property), {property, fullText: true, language, term}]);
    } else if (!term) {
      if (index < 0) return;
      this.filter.set(current.filter((_, i) => i !== index));
    } else if (index < 0) {
      this.filter.set([...current, {property, term, fullText: true, language, languages: null}]);
    } else {
      this.filter.set(current.map((item, i) => i === index ? {...item, term} : item));
    }
    this.page.set(1);
    void this.fetch();
  }

  /** The Events header: keeps the page's rows in an offer with the text in its name; never sent to the backend */
  protected searchEvents(term: string): void {
    this.eventsTerm.set(term);
    this.saveState();
  }

  /** Choosing a type lists its articles from the first page; clearing it drops the type only */
  protected selectType(name: string | null): void {
    const type = name ? this.types().find(candidate => candidate.name === name) : null;
    this.selectedType.set(type ? {...type} : {name: '', title: ''});
    this.page.set(1);
    void this.fetch();
  }

  /** The channels chosen, by key; none chosen lists the articles of all the staff member's channels */
  protected selectChannels(keys: string[] | null): void {
    const chosen = keys ?? [];
    this.selectedChannels.set(this.channels().filter(channel => chosen.includes(channel.key)));
    this.page.set(1);
    void this.fetch();
  }

  protected setShowArchived(value: boolean): void {
    this.showArchived.set(value);
    this.page.set(1);
    void this.fetch();
  }

  protected setShowInactive(value: boolean): void {
    this.showInactive.set(value);
    this.page.set(1);
    void this.fetch();
  }

  protected setShowPrivate(value: boolean): void {
    this.showPrivate.set(value);
    this.page.set(1);
    void this.fetch();
  }

  /** An article opens on its Details tab */
  protected open(row: ArticleRow): void {
    void this.router.navigate([DETAILS_URL, row._id, 'details-article']);
  }

  /**
   * Creates a copy of the row's article, then changes the copy to the row's categories, schedule, media, archived state
   * and descriptions, not public. The listing is read again; nothing is shown, whether the copy worked or not.
   */
  protected async copy(row: ArticleRow): Promise<void> {
    const copy = articleCopy(row.article, this.language, text => this.juicebox.slugify(text));
    try {
      const created = await this.service.create(copy.create, this.language);
      if (created?.success && created.payload?._id) await this.service.put(created.payload._id, copy.update);
    } catch {
      // As the old listing: nothing is shown
    }
    await this.fetch();
  }

  /** Asks first; deleted, "Article deleted" shows and the listing is read again */
  protected delete(row: ArticleRow): void {
    const data: ConfirmationDialogData = {
      action: this.i18n.transform('delete'),
      subject: textIn(row.article.name, this.language) ?? '',
      destructive: true,
    };
    this.dialog
      .open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {data})
      .closed.subscribe(async confirmed => {
        if (!confirmed) return;
        const result = await this.service.delete(row._id).catch(() => null);
        if (!result?.success) {
          this.juicebox.showToast('error', this.i18n.transform('article_delete_failed'));
          return;
        }
        this.juicebox.showToast('success', this.i18n.transform('article_deleted'));
        await this.fetch();
      });
  }

  /**
   * The configuration's options, `amgshop`, the VAT rates and, where the configuration is there, the channels the staff
   * member may read: as in the old listing, the articles are those of these channels wherever channels are configured,
   * and the Channel filter shows only with `filterChannel`
   */
  private async loadConfiguration(): Promise<void> {
    const [config, amg, rates] = await Promise.all([
      this.configuration.getByKey('juicecommerce:articles').catch(() => null),
      this.configuration.getByKey('amgshop').catch(() => null),
      loadVatRates(this.configuration).catch(() => []),
    ]);
    const options: ArticlesOptions | null = config?.success && config.payload?.options ? config.payload.options : null;
    this.options.set(options);
    this.amgShop.set(!!amg?.success);
    this.vatRates.set(rates);
    if (!options) return;
    const channels: MappedChannel[] = await this.channelService.fetchChannels().catch(() => []);
    this.channelsByKey.set(new Map(channels.map(channel => [channel.key, channel] as const)));
    this.channels.set(channels
      .filter(channel => this.channelService.isChannelAllowed(channel.key))
      .map(channel => ({key: channel.key, code: channel.code})));
    // Kept channels the staff member may no longer read are dropped
    const allowed = new Set(this.channels().map(channel => channel.key));
    this.selectedChannels.update(chosen => chosen.filter(channel => allowed.has(channel.key)));
  }

  private async fetch(): Promise<void> {
    const request = ++this.request;
    this.keepFilters();
    this.saveState();
    // The staff member may read no channel, or the channels can't be read
    if (this.filterChannel() && !this.channels().length) {
      this.articles.set([]);
      this.count.set(0);
      return;
    }
    const sort = this.sort();
    const result = await this.service.fetch(this.page() - 1, this.pageSize(), {
      sort: {prop: SORT_PROPS[sort.prop] ?? sort.prop, dir: sort.dir},
      filter: [...this.filter(), ...this.channelTerms(), ...this.stateTerms()],
      filters: {archived: this.showArchived(), type: this.selectedType().name},
    }).catch(() => null);
    if (request !== this.request || !result?.success) return;
    const items = result.payload?.items ?? [];
    const count = result.payload?.count ?? 0;
    // Fewer articles than when the listing was left or filtered: its last page
    const lastPage = Math.max(Math.ceil(count / this.pageSize()), 1);
    if (!items.length && this.page() > lastPage) {
      this.page.set(lastPage);
      return this.fetch();
    }
    this.availableById.set({});
    if (this.filterChannel()) {
      this.creatable.set(new Set(items
        .filter(article => this.channelService.isChannelAllowed(article.attributes?.['channel'], 'create'))
        .map(article => article._id)));
    }
    this.articles.set(items);
    this.count.set(count);
    if (this.pane) return;
    this.loadAvailability(items, request);
    if (this.amgShop() && !this.filterChannel()) void this.loadOffers(request);
  }

  /** The chosen channels, else all the staff member's channels */
  private channelTerms(): ArticleSearchTerm[] {
    const chosen = this.selectedChannels();
    const channels = chosen.length ? chosen : this.channels();
    return channels.map(({key}) => ({property: 'attributes.channel', fullText: false, language: false, term: key}));
  }

  /** With `CSconfig` the inactive and private switches; with `filterChannel` alone "Show inactive" as it stands */
  private stateTerms(): ArticleSearchTerm[] {
    const term = (property: string, value: string): ArticleSearchTerm => ({property, fullText: false, language: false, term: value});
    if (this.carlStahl()) {
      return [term('active', this.showInactive() ? 'true' : 'false'), term('public', this.showPrivate() ? 'false' : 'true')];
    }
    return this.filterChannel() ? [term('active', this.showInactive().toString())] : [];
  }

  /** Today's availability of each article, from and to today's date at midnight UTC */
  private loadAvailability(articles: Article[], request: number): void {
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    for (const article of articles) {
      this.service.getArticleAvailability(article._id, {from: today, to: today}).then(result => {
        if (request !== this.request || !result) return;
        const quantity = availableQuantity(article, result.payload as DayAvailability | undefined);
        this.availableById.update(available => ({...available, [article._id]: quantity}));
      }).catch(() => undefined);
    }
  }

  /** With `amgshop`: the first offers, to show the offers each article is in */
  private async loadOffers(request: number): Promise<void> {
    const result = await this.offersService.fetchOffers(0, OFFERS_LIMIT, {}).catch(() => null);
    if (request !== this.request) return;
    this.offers.set(Array.isArray(result?.offers) ? result.offers : []);
  }

  private typedTerm(property: string): string {
    return this.filter().find(item => item.property === property)?.term ?? '';
  }

  /** The channels, the type and the switches are kept in the browser each time the listing is read */
  private keepFilters(): void {
    const kept: KeptFilters = {
      selectedChannels: this.selectedChannels().filter(Boolean),
      selectedType: this.selectedType(),
      showInactive: this.showInactive(),
      showPrivate: this.showPrivate(),
      showArchived: this.showArchived(),
    };
    try {
      localStorage.setItem(KEPT_FILTERS_KEY, JSON.stringify(kept));
    } catch {
      // Not kept where storage is not available
    }
  }

  /** The listing starts with the channels and the type kept and the switches that were on */
  private restoreKeptFilters(): void {
    let kept: KeptFilters | null = null;
    try {
      kept = JSON.parse(localStorage.getItem(KEPT_FILTERS_KEY) ?? 'null');
    } catch {
      kept = null;
    }
    if (!kept || typeof kept !== 'object') return;
    if (kept.showArchived) this.showArchived.set(true);
    if (kept.selectedType?.name !== undefined) this.selectedType.set(kept.selectedType);
    if (kept.showInactive) this.showInactive.set(true);
    if (kept.showPrivate) this.showPrivate.set(true);
    if (Array.isArray(kept.selectedChannels)) this.selectedChannels.set(kept.selectedChannels.filter(channel => channel?.key));
  }

  private saveState(): void {
    this.listingState.save({
      page: this.page(),
      pageSize: this.pageSize(),
      sort: this.sort(),
      filter: this.filter(),
      events: this.eventsTerm(),
    });
  }

  private restore(state: ListingState): void {
    this.page.set(state.page);
    this.pageSize.set(state.pageSize);
    this.sort.set(state.sort);
    this.filter.set(state.filter);
    this.eventsTerm.set(state.events);
  }
}
