import {Component, computed, inject, OnInit, signal} from '@angular/core';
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
} from '../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {injectListingPane, injectListingState} from '../../../shared/components/listing-pane/listing-pane';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../categories/categories.service';
import {Category} from '../../categories/categories.types';
import {OffersTranslationPipe} from '../i18n/offers.translation';
import {firstLanguageText, OFFERS_URL} from '../offers-shared';
import {OffersService} from '../offers.service';
import {Offer, OfferListFilters, OfferSearchTerm, OfferType} from '../offers.types';
import {dateOnly, listedName, offerCity, offerCopy} from './offer-rows';
import {OfferListingService} from './offer-listing.service';
import {OFFERS_LISTING_STATE} from './offers-listing.state';

const DETAILS_URL = `${OFFERS_URL}/details`;
const CREATE_URL = `${OFFERS_URL}/offer-wizard`;
/** "All" in the type and category filters, as the old listing's first option */
const ALL = 'All';
const NO_SORT: SortState = {prop: '', dir: ''};
/** The categories the listing reads, of which it offers the first level */
const CATEGORIES_PAGE_SIZE = 100;
/** The seating export: the backend's export and the columns it is asked for */
const SEATING_EXPORT = 'owners:excel:export';
const SEATING_COLUMNS = ['firstname', 'lastname', 'asset', 'block', 'seat', 'row', 'quantity'];

/** A header's text field: what it searches */
type SearchProperty = 'name' | 'location.city';

/** What the listing comes back to from an offer: the page, its size, the sort, the filters and a header's search */
interface ListingState {
  page: number;
  pageSize: number;
  sort: SortState;
  type: string | null;
  category: string | null;
  archived: boolean;
  typedName: string;
  typedLocation: string;
  /** The rows were found by typing in this header */
  searched: SearchProperty | null;
}

/** A listed offer with what its row shows */
interface OfferRow {
  _id: string;
  offer: Offer;
  typeLabel: string;
  city: string;
  nameCode: string | null;
  nameText: string;
  /** The name with its language's code, for the compact list and the buttons' names */
  nameLabel: string;
  startDate: string;
  endDate: string;
  hasAssets: boolean;
}

/** A first-level category in the category filter */
interface CategoryOption {
  id: string;
  name: string;
}

/**
 * The offers of the staff member's organisation, page by page, newest first: type, location, name and dates, filtered
 * by type, category, the Location and Name headers and the archived switch. "Add new" opens the create page; each row
 * copies, deletes or exports the seating of its offer, and a click opens it. Next to an open offer it is the compact
 * list.
 */
@Component({
  selector: 'app-offers-listing',
  templateUrl: './offers-listing.component.html',
  styleUrl: './offers-listing.component.scss',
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
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class OffersListingComponent implements OnInit {
  /** Set when this is the compact list next to an open offer, not the page itself */
  protected readonly pane = injectListingPane();
  private readonly listingState = injectListingState<ListingState>(OFFERS_LISTING_STATE);
  private readonly service = inject(OffersService);
  private readonly listingService = inject(OfferListingService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  protected readonly detailsUrl = DETAILS_URL;
  protected readonly all = ALL;
  protected readonly pageSizeOptions = [10, 20, 30, 50];
  protected readonly canCopy = !!this.juicebox.hasPermission('offers:role#updated');
  protected readonly canDelete = !!this.juicebox.hasPermission('offers:role#delete');
  protected readonly canExport = !!this.juicebox.hasPermission('events:role#export');
  protected readonly showCategories = !!this.juicebox.hasPermission('events:role#additional');

  private readonly types: OfferType[] = this.service.getOfferTypes();
  private readonly typeLabels = new Map(this.types.map(type => [type.type as string, String(this.i18n.transform(type.type))]));
  /** "All" and the six types, each by its label */
  private readonly typeChoices = [ALL, ...this.types.map(type => type.type)]
    .map(type => ({type, label: String(this.i18n.transform(type))}));
  protected readonly typeSearch = signal('');
  /** The types whose stored name holds what is typed in "Search type" */
  protected readonly typeOptions = computed(() => {
    const typed = this.typeSearch().toLowerCase();
    return typed ? this.typeChoices.filter(choice => choice.type.toLowerCase().includes(typed)) : this.typeChoices;
  });
  protected readonly categories = signal<CategoryOption[]>([]);

  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly sort = signal<SortState>(NO_SORT);
  protected readonly count = signal(0);
  /** The type and the category chosen: `All`, one of them, or null once cleared */
  protected readonly typeChoice = signal<string | null>(null);
  protected readonly categoryChoice = signal<string | null>(null);
  protected readonly showArchived = signal(false);
  /** What stands in the Name and Location headers */
  protected readonly typedName = signal('');
  protected readonly typedLocation = signal('');
  /** The rows were found by typing in this header */
  private searched: SearchProperty | null = null;

  private readonly offers = signal<Offer[]>([]);
  protected readonly rows = computed<OfferRow[]>(() => {
    const missing = String(this.i18n.transform('missing_name_translation'));
    return this.offers().map(offer => {
      const name = listedName(offer.name, this.language);
      const nameText = name?.text ?? missing;
      return {
        _id: offer._id,
        offer,
        typeLabel: this.typeLabels.get(offer.type ?? '') ?? offer.type ?? '',
        city: offerCity(offer.location, this.language) || String(this.i18n.transform('location_web')),
        nameCode: name?.code ?? null,
        nameText,
        nameLabel: name?.code ? `[${name.code}] ${nameText}` : nameText,
        startDate: dateOnly(offer.startDate),
        endDate: dateOnly(offer.endDate),
        hasAssets: !!offer.assets,
      };
    });
  });

  protected readonly columns: ColumnConfig[] = [
    {key: 'type', label: this.label('type'), width: '130px', sortable: true},
    {key: 'location.city', label: this.label('location'), width: '180px', sortable: true},
    {key: 'name', label: this.label('name'), sortable: true, listRole: 'name'},
    {key: 'startDate', label: this.label('start_date'), width: '130px'},
    {key: 'endDate', label: this.label('end_date'), width: '130px'},
    {key: 'actions', label: this.label('actions'), width: '136px', align: 'right', ellipsis: false},
  ];
  protected readonly compactColumns: ColumnConfig[] = [{key: 'name', label: this.label('name')}];

  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  async ngOnInit(): Promise<void> {
    const restored = this.listingState.restore();
    if (restored) this.restore(restored);
    if (!this.pane) {
      this.juicebox.navigationEvent({
        location: this.i18n.transform('offers'),
        subject: this.i18n.transform('listing'),
        link: null,
      });
      this.juicebox.setActionButtons([{
        title: this.i18n.transform('add_new'),
        type: 'btn-primary',
        icon: 'add',
        permissions: 'offers:role#create',
        callback: () => this.router.navigateByUrl(CREATE_URL),
      }]);
      void this.loadCategories();
    }
    if (restored?.searched) {
      await this.search(restored.searched, restored.searched === 'name' ? restored.typedName : restored.typedLocation);
    } else {
      await this.fetch();
    }
  }

  /** A new page size reads the first page; a page reads that page */
  protected onPage(event: PageEvent): void {
    if (event.pageSize !== this.pageSize()) {
      this.pageSize.set(event.pageSize);
      this.page.set(1);
    } else {
      this.page.set(event.pageIndex + 1);
    }
    void this.fetch();
  }

  /** Sorting reads the listing again on the page it is on; the sort stays */
  protected onSort(sort: SortState): void {
    this.sort.set(sort);
    void this.fetch();
  }

  /** "All" or clearing lists every type; either reads the page the listing is on */
  protected selectType(type: string | null): void {
    this.typeChoice.set(type);
    void this.fetch();
  }

  /** "All" or clearing lists every category; either reads the page the listing is on */
  protected selectCategory(category: string | null): void {
    this.categoryChoice.set(category);
    void this.fetch();
  }

  protected setShowArchived(value: boolean): void {
    this.showArchived.set(value);
    this.page.set(1);
    void this.fetch();
  }

  /**
   * A key typed in the Name or Location header: the table empties and lists in its place, from the first page, as many
   * offers as the page size with the text in their name or city, archived or not, of the type and category chosen
   */
  protected typed(property: SearchProperty, term: string): void {
    void this.search(property, term);
  }

  /** An offer opens on its Details tab */
  protected open(row: OfferRow): void {
    void this.router.navigate([DETAILS_URL, row._id, 'offer-details']);
  }

  /** Creates an offer from a copy of the row; the listing is read again, nothing is shown */
  protected async copy(row: OfferRow): Promise<void> {
    await this.service.createOffer(offerCopy(row.offer, this.language, text => this.juicebox.slugify(text))).catch(() => null);
    await this.fetch();
  }

  /** "Delete offer?"; OK deletes it and reads the listing again with the filters chosen, nothing is shown */
  protected delete(row: OfferRow): void {
    this.confirm({completeMessage: this.i18n.transform('delete_offer_question'), excludeQuestionMark: true, destructive: true},
      async () => {
        await this.listingService.deleteOffer(row._id).catch(() => null);
        await this.fetch();
      });
  }

  /**
   * "Export offer seating?"; OK asks for the owners of the offer's assets with their seats and saves them as
   * `export.xlsx`. A failed export shows nothing.
   */
  protected exportSeating(row: OfferRow): void {
    this.confirm({completeMessage: this.i18n.transform('export_offer_seating_question'), excludeQuestionMark: true},
      async () => {
        const filters = {organisation_id: this.juicebox.getUser()?.organisation_id, offer: row.offer};
        try {
          const file = await this.listingService.getExport(SEATING_EXPORT, {columns: SEATING_COLUMNS, filters});
          this.juicebox.downloadBlob(new Blob([file], {type: 'application/vnd.ms-excel'}), 'export.xlsx');
        } catch {
          // As the old listing: nothing is shown
        }
      });
  }

  private confirm(data: ConfirmationDialogData, confirmed: () => Promise<void>): void {
    this.dialog
      .open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {data})
      .closed.subscribe(answer => {
        if (answer) void confirmed();
      });
  }

  /** What the listing sends with the page: the archived switch, the type and category chosen, the sort */
  private filters(): OfferListFilters {
    const filters: OfferListFilters = {archived: this.showArchived()};
    const type = this.typeChoice();
    if (type && type !== ALL) filters.type = type as OfferListFilters['type'];
    const category = this.categoryChoice();
    if (category && category !== ALL) filters.category = category;
    const sort = this.sort();
    if (sort.dir) {
      filters.sort = {prop: sort.prop, dir: sort.dir as 'asc' | 'desc'};
      filters.language = this.language;
    }
    return filters;
  }

  private async fetch(): Promise<void> {
    const request = ++this.request;
    this.searched = null;
    this.saveState();
    const result = await this.service.fetchOffers(this.page() - 1, this.pageSize(), {...this.filters()}).catch(() => null);
    if (request !== this.request || !result) return;
    const items: Offer[] = result.offers ?? [];
    const count: number = result.count ?? 0;
    // Fewer offers than the page shown: the last page
    const lastPage = Math.max(Math.ceil(count / this.pageSize()), 1);
    if (!items.length && this.page() > lastPage) {
      this.page.set(lastPage);
      return this.fetch();
    }
    this.offers.set(items);
    this.count.set(count);
  }

  private async search(property: SearchProperty, term: string): Promise<void> {
    const request = ++this.request;
    (property === 'name' ? this.typedName : this.typedLocation).set(term);
    this.searched = property;
    this.page.set(1);
    this.offers.set([]);
    this.saveState();
    const params: OfferSearchTerm = {property, fullText: true, language: this.language, term};
    const result = await this.service.searchOffers(0, this.pageSize(), params, this.filters()).catch(() => null);
    if (request !== this.request || !result) return;
    const items: Offer[] = result.items ?? [];
    this.offers.set(items);
    this.count.set(items.length);
  }

  /** The first-level categories among the first 100, with "All" first; read also where the filter is hidden */
  private async loadCategories(): Promise<void> {
    const options: Parameters<CategoriesService['fetch']>[3] & {filters: Record<string, unknown>} = {filters: {}};
    const result = await this.categoriesService.fetch([], 0, CATEGORIES_PAGE_SIZE, options).catch(() => null);
    if (!result?.success) return;
    const items: Category[] = result.payload?.items ?? [];
    this.categories.set(items
      .filter(category => !category.parent_id)
      .map(category => ({id: category._id, name: firstLanguageText(category.name)})));
  }

  private saveState(): void {
    this.listingState.save({
      page: this.page(),
      pageSize: this.pageSize(),
      sort: this.sort(),
      type: this.typeChoice(),
      category: this.categoryChoice(),
      archived: this.showArchived(),
      typedName: this.typedName(),
      typedLocation: this.typedLocation(),
      searched: this.searched,
    });
  }

  private restore(state: ListingState): void {
    this.page.set(state.page);
    this.pageSize.set(state.pageSize);
    this.sort.set(state.sort);
    this.typeChoice.set(state.type);
    this.categoryChoice.set(state.category);
    this.showArchived.set(state.archived);
    this.typedName.set(state.typedName);
    this.typedLocation.set(state.typedLocation);
  }

  private label(key: string): string {
    return String(this.i18n.transform(key));
  }
}

