import {DecimalPipe, DatePipe} from '@angular/common';
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {Router, RouterLink} from '@angular/router';
import {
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
import {injectListingPane, injectListingState, ListingStateService} from '../../../shared/components/listing-pane/listing-pane';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {COMMERCE_URL, inLanguage, loadWorkflows, PAYMENT_METHODS, searchTerm, stateName} from '../commerce-shared';
import {CommerceService} from '../commerce.service';
import {Order, OrderCustomer, OrderFilters, Texts, WorkflowDefinition} from '../commerce.types';
import {CreateOrderDialogComponent} from '../create/create-order-dialog.component';
import {CommerceTranslationPipe} from '../i18n/commerce.translation';

const DETAILS_URL = `${COMMERCE_URL}/details`;
const STATE_KEY = 'commerce';
const DEFAULT_SORT: SortState = {prop: 'updated', dir: 'desc'};
/** The states hidden before a workflow is chosen, and for a workflow whose key names commerce */
const COMMERCE_HIDDEN = ['cart', 'order'];
/** The states hidden for any other workflow */
const OTHER_HIDDEN = ['approved-vendor', 'send-invoice', 'stock:processed'];

/** The field each sorting column sorts by on the backend */
const SORT_PROPS: Record<string, string> = {
  number: 'number',
  invoiceNumber: 'attributes.invoiceNumber',
  updated: 'updated',
  state: 'workflow.state',
  total: 'totals.grossValue',
  discount: 'totals.discount',
  lastname: 'lastname',
  email: 'email',
};

/** The header filters: the column, and the property its text filters */
const TEXT_FILTERS: Record<string, string> = {
  number: 'number',
  invoiceNumber: 'attributes.invoiceNumber',
  lastname: 'lastname',
  email: 'email',
};

interface ListingState {
  page: number;
  pageSize: number;
  sort: SortState;
  typed: Record<string, string>;
  workflow: string | null | undefined;
  state: string | null;
  states: string[];
  exclude: string[];
  paymentMethod: string | null;
  hideCheckoutV2: boolean;
}

/** A listed order with what its row shows */
interface OrderRow extends Order {
  _customer: OrderCustomer;
  stateText: string;
  completed: boolean;
  fees: string;
  offer: string;
}

/**
 * The orders of the staff member's organisation, newest change first, with the old listing's filters: workflow,
 * state, hidden states, payment method, four header filters and, with `amg_commerce`, the checkout v2 switch. A click
 * opens an order; "Create new" creates one for a customer. Next to an open order it is the compact list.
 */
@Component({
  selector: 'app-commerce-listing',
  templateUrl: './commerce-listing.component.html',
  styleUrl: './commerce-listing.component.scss',
  imports: [
    RouterLink,
    DatePipe,
    DecimalPipe,
    DataTableComponent,
    CellDefDirective,
    HeaderDefDirective,
    CompactRowDefDirective,
    FormFieldComponent,
    LabelComponent,
    SelectComponent,
    OptionComponent,
    SlideToggleComponent,
    IconComponent,
    TooltipDirective,
    CommerceTranslationPipe,
  ],
  providers: [CommerceTranslationPipe],
})
export class CommerceListingComponent implements OnInit {
  protected readonly pane = injectListingPane();
  private readonly listingState = injectListingState<ListingState>(STATE_KEY);
  private readonly service = inject(CommerceService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);
  private readonly i18n = inject(CommerceTranslationPipe);
  private readonly listingStates = inject(ListingStateService);
  private readonly language = this.juicebox.getLanguage();
  /** On a phone the header templates stand above the rows as filters; the fees header's explanation stays out */
  protected readonly phone = inject(ViewportService).phone;

  protected readonly detailsUrl = DETAILS_URL;
  protected readonly pageSizeOptions = [10, 20, 30, 50];
  protected readonly paymentMethods = PAYMENT_METHODS.map(value => ({value, name: this.i18n.transform(value)}));
  /** The header filters' columns, with the label that names each */
  protected readonly textFilters = [
    {column: 'number', label: String(this.i18n.transform('order_number'))},
    {column: 'invoiceNumber', label: String(this.i18n.transform('invoice_number'))},
    {column: 'lastname', label: String(this.i18n.transform('customer_lastname'))},
    {column: 'email', label: String(this.i18n.transform('customer_email'))},
  ];

  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);
  protected readonly sort = signal<SortState>(DEFAULT_SORT);
  protected readonly count = signal(0);
  private readonly orders = signal<Order[]>([]);
  /** The name of each order's event, with `amg_commerce` */
  private readonly offerNames = signal(new Map<string, Texts>());
  /** What is typed in the header filters, by property */
  protected readonly typed = signal<Record<string, string>>({});
  /** The header filters' texts, by column */
  protected readonly typedByColumn = computed(() => {
    const typed = this.typed();
    return Object.fromEntries(Object.entries(TEXT_FILTERS).map(([column, property]) => [column, typed[property] ?? '']));
  });

  protected readonly workflows = signal<WorkflowDefinition[]>([]);
  protected readonly workflow = signal<string | null | undefined>(null);
  /** The chosen workflow's states, by their name in the admin's language */
  protected readonly states = signal<Array<{value: string; name: string}>>([]);
  protected readonly state = signal<string | null>(null);
  protected readonly exclude = signal<string[]>(COMMERCE_HIDDEN);
  /** Empty at first, as the old listing sent it, and null once cleared */
  protected readonly paymentMethod = signal<string | null>('');
  protected readonly hideCheckoutV2 = signal(true);
  /** `amg_commerce`: the Offer column and the checkout v2 switch, no fees */
  protected readonly amgCommerce = signal(false);

  protected readonly columns = computed<ColumnConfig[]>(() => {
    const label = (key: string) => String(this.i18n.transform(key));
    const amg = this.amgCommerce();
    // The number columns get narrow fixed widths, as the old list's, so the table fits beside the sidebar: each column
    // without a width keeps the data table's 120px minimum
    return [
      {key: 'result', label: label('result'), width: '80px', sortable: false},
      {key: 'number', label: label('order_number'), sortable: true, listRole: 'name'},
      {key: 'invoiceNumber', label: label('invoice_number'), sortable: true},
      ...(amg ? [{key: 'offer', label: label('offer'), sortable: false}] : []),
      {key: 'updated', label: label('date'), sortable: true},
      {key: 'state', label: label('state'), sortable: true},
      {key: 'total', label: label('total_price'), width: '110px', sortable: true, align: 'right' as const},
      {key: 'discount', label: label('discount'), width: '96px', sortable: true, align: 'right' as const},
      {key: 'items', label: label('amount_of_items'), width: '96px', sortable: false, align: 'right' as const},
      ...(amg ? [] : [{key: 'fees', label: label('fees'), width: '110px', sortable: false}]),
      {key: 'lastname', label: label('customer_lastname'), sortable: true},
      {key: 'email', label: label('customer_email'), sortable: true},
    ];
  });
  protected readonly compactColumns: ColumnConfig[] = [{key: 'number', label: String(this.i18n.transform('order_number'))}];

  protected readonly rows = computed<OrderRow[]>(() => {
    const names = this.offerNames();
    return this.orders().map(order => {
      const attributes = order.attributes ?? {};
      const state = order.workflow ? order.workflow.state : order.remaining_workflow?.state;
      return {
        ...order,
        _customer: order._customer ?? order.customer ?? {lastname: '', email: ''},
        stateText: stateName(this.i18n, state),
        completed: order.workflow?.state === 'completed' || order.workflow?.state === 'stock:shipped',
        fees: feesOf(attributes),
        offer: inLanguage(names.get(order._id), this.language),
      };
    });
  });

  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  async ngOnInit(): Promise<void> {
    const restored = this.listingState.restore();
    if (restored) this.restore(restored);
    if (!this.pane) {
      this.juicebox.navigationEvent({
        location: this.i18n.transform('commerces'),
        subject: this.i18n.transform('listing'),
        link: COMMERCE_URL,
      });
      this.juicebox.setActionButtons([{
        title: this.i18n.transform('create_commerce'),
        type: 'btn-primary',
        icon: 'add',
        callback: () => this.create(),
      }]);
      const [workflows, config] = await Promise.all([
        loadWorkflows(this.configuration),
        this.configuration.getByKey('juicecommerce:commerce'),
      ]);
      this.workflows.set(workflows);
      this.amgCommerce.set(!!(config?.success && config.payload?.options?.amg_commerce));
      // A single workflow is chosen when the listing opens
      if (!restored && workflows.length === 1) {
        await this.selectWorkflow(workflows[0].key);
        return;
      }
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

  protected onSort(sort: SortState): void {
    this.sort.set(sort.dir ? sort : DEFAULT_SORT);
    void this.fetch();
  }

  /** A header filter: the listing follows from its first page; an emptied filter is dropped */
  protected onFilter(column: string, term: string): void {
    const property = TEXT_FILTERS[column];
    // Clearing a filter that isn't set reads nothing, as the old prepareSearchTerm resolved it
    if (!term && !(property in this.typed())) return;
    this.typed.update(typed => {
      const {[property]: _dropped, ...rest} = typed;
      return term ? {...rest, [property]: term} : rest;
    });
    this.page.set(1);
    void this.fetch();
  }

  /**
   * Choosing a workflow keeps its orders, offers its states and presets the hidden states; clearing it drops the
   * workflow and the state filters and takes the state filters away, the payment method and hidden states staying.
   */
  protected async selectWorkflow(key: string | null): Promise<void> {
    if (!key) {
      this.workflow.set(undefined);
      this.states.set([]);
      this.state.set(null);
      await this.fetch();
      return;
    }
    this.workflow.set(key);
    this.states.set([]);
    const result = await this.configuration.getByKey(key);
    if (!result?.success) return;
    this.exclude.set(key.includes('commerce') ? [...COMMERCE_HIDDEN] : [...OTHER_HIDDEN]);
    const states: Array<{state: string}> = result.payload?.options?.states ?? [];
    this.states.set(states.map(({state}) => ({value: state, name: stateName(this.i18n, state)})));
    this.state.set(null);
    await this.fetch();
  }

  protected selectState(state: string | null): void {
    this.state.set(state ?? null);
    void this.fetch();
  }

  protected setExclude(states: string[] | null): void {
    this.exclude.set(states ?? []);
    void this.fetch();
  }

  protected selectPaymentMethod(method: string | null): void {
    this.paymentMethod.set(method ?? null);
    void this.fetch();
  }

  protected setHideCheckoutV2(hide: boolean): void {
    this.hideCheckoutV2.set(hide);
    this.page.set(1);
    void this.fetch();
  }

  protected open(row: Order): void {
    void this.router.navigate([DETAILS_URL, row._id, 'details-commerce']);
  }

  /** "Create new": the new order opens on its Details tab */
  private create(): void {
    this.dialog
      .open<CreateOrderDialogComponent, undefined, string>(CreateOrderDialogComponent, {disableClose: true})
      .closed.subscribe(orderId => {
        if (!orderId) return;
        // The compact list beside the new order starts afresh, on the first page where the newest order is
        this.listingStates.forget(STATE_KEY);
        void this.router.navigateByUrl(`${DETAILS_URL}/${orderId}/details-commerce`);
      });
  }

  private filters(): OrderFilters {
    const filters: OrderFilters = {
      exclude: this.exclude(),
      workflow: this.workflow(),
      payment_method: this.paymentMethod(),
      hide_checkout_v2: this.hideCheckoutV2(),
    };
    const state = this.state();
    if (state) filters.state = state;
    return filters;
  }

  private async fetch(): Promise<void> {
    const request = ++this.request;
    this.saveState();
    const sort = this.sort();
    const result = await this.service.fetch(this.page() - 1, this.pageSize(), {
      sort: {prop: SORT_PROPS[sort.prop] ?? sort.prop, dir: sort.dir as 'asc' | 'desc'},
      filter: Object.entries(this.typed()).map(([property, term]) => searchTerm(property, term)),
      filters: this.filters(),
    });
    if (request !== this.request) return;
    if (!result?.success) {
      this.orders.set([]);
      return;
    }
    const items = result.payload?.items ?? [];
    const count = result.payload?.count ?? 0;
    // Fewer orders than when the listing was left or filtered: its last page
    const lastPage = Math.max(Math.ceil(count / this.pageSize()), 1);
    if (!items.length && this.page() > lastPage) {
      this.page.set(lastPage);
      return this.fetch();
    }
    this.orders.set(items);
    this.count.set(count);
    if (this.amgCommerce()) void this.loadOfferNames(items, request);
  }

  /** With `amg_commerce`: each order's event, the last of its items whose article is an event; each article read once */
  private async loadOfferNames(orders: Order[], request: number): Promise<void> {
    const ids = [...new Set(orders.flatMap(order => (order.items ?? []).map(item => item.article_id)))];
    const articles = new Map(await Promise.all(ids.map(async id => [id, await this.service.getArticle(id).catch(() => null)] as const)));
    if (request !== this.request) return;
    const names = new Map<string, Texts>();
    for (const order of orders) {
      for (const item of order.items ?? []) {
        const article = articles.get(item.article_id);
        if (article?.success && article.payload?.type === 'event' && article.payload.name) names.set(order._id, article.payload.name);
      }
    }
    this.offerNames.set(names);
  }

  private saveState(): void {
    this.listingState.save({
      page: this.page(),
      pageSize: this.pageSize(),
      sort: this.sort(),
      typed: this.typed(),
      workflow: this.workflow(),
      state: this.state(),
      states: this.states().map(state => state.value),
      exclude: this.exclude(),
      paymentMethod: this.paymentMethod(),
      hideCheckoutV2: this.hideCheckoutV2(),
    });
  }

  private restore(state: ListingState): void {
    this.page.set(state.page);
    this.pageSize.set(state.pageSize);
    this.sort.set(state.sort);
    this.typed.set(state.typed);
    this.workflow.set(state.workflow);
    this.state.set(state.state);
    this.states.set(state.states.map(value => ({value, name: stateName(this.i18n, value)})));
    this.exclude.set(state.exclude);
    this.paymentMethod.set(state.paymentMethod);
    this.hideCheckoutV2.set(state.hideCheckoutV2);
  }
}

/** The platform fee, the payment fee and the article fee in euros, for an order with a platform fee */
function feesOf(attributes: Record<string, unknown>): string {
  const platform = Number(attributes['platform_fee_amount']);
  if (!platform) return '';
  const euros = (cents: unknown) => (Number(cents) / 100).toFixed(2);
  const article = attributes['article_fee_amount'];
  return `${euros(platform)} + ${euros(attributes['payment_fee_amount'])}${article ? ` + ${euros(article)}` : ''}`;
}
