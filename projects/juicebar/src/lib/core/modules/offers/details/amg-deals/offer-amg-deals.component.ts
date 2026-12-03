import {CdkTableModule} from '@angular/cdk/table';
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  DialogService,
  FormFieldComponent,
  IconComponent,
  LabelComponent,
  OptionComponent,
  PageEvent,
  PaginatorComponent,
  ProgressSpinnerComponent,
  SelectComponent,
  TooltipDirective,
} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {AMG_PAGE_SIZE, amgCrumb, offerOrNull, pageOf} from '../amg-dashboard/amg-dashboard-shared';
import {AmgGaugeComponent} from '../amg-dashboard/gauge/amg-gauge.component';
import {
  articleProjectIds,
  ChartBar,
  chartBars,
  DEAL_STATE_ICONS,
  DealFigures,
  dealsListed,
  DealStateIcon,
  eventsStock,
  projectFigures,
  reportFigures,
  reportTime,
} from './amg-deals-shared';
import {AmgDealsService} from './amg-deals.service';
import {DealContact, DealFilter, DealProduct, ZohoDeal} from './amg-deals.types';
import {DealDetailsDialogComponent} from './deal-details-dialog.component';
import {AmgProductsChartComponent} from './products-chart/amg-products-chart.component';

/** A deal's row in the list */
interface DealRow {
  kind: 'row';
  deal: ZohoDeal;
  open: boolean;
  icon: DealStateIcon | null;
  stateTitle: string;
}

/** A deal's details, the row under its own: its contacts twice over, then its products */
interface DealDetail {
  kind: 'detail';
  deal: ZohoDeal;
  icon: DealStateIcon | null;
  stateTitle: string;
  contacts: DealContact[];
  products: DealProduct[];
}

type ListEntry = DealRow | DealDetail;

/** The deals' columns, in the old order */
const COLUMNS = ['details', 'state', 'name', 'guests', 'customer', 'source', 'address', 'email', 'phone', 'summary', 'actions'];

/**
 * AMG's page of an offer's deals from Zoho, at `offer-amg` (no tab leads to it): gauges of the places sold, reserved
 * and cancelled against the stock of the offer's events, a chart of the products sold, and the deals with their
 * contacts and products, narrowed by state and project ID. A deal's row opens its details dialog. Everything is read;
 * the page changes nothing.
 */
@Component({
  selector: 'app-offer-amg-deals',
  templateUrl: './offer-amg-deals.component.html',
  styleUrl: './offer-amg-deals.component.scss',
  imports: [
    CdkTableModule,
    CardComponent,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    ProgressSpinnerComponent,
    PaginatorComponent,
    FormFieldComponent,
    LabelComponent,
    SelectComponent,
    OptionComponent,
    AmgGaugeComponent,
    AmgProductsChartComponent,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class OfferAmgDealsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly articles = inject(ArticlesService);
  private readonly zoho = inject(AmgDealsService);
  private readonly dialog = inject(DialogService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  private offerId: string | null = null;
  private offer: Offer | null = null;
  /** The offer's articles, read once for the page (they don't change here) */
  private offerArticles: Article[] | null = null;
  /** Counts the reads, so a slower earlier answer cannot replace a later one */
  private request = 0;

  protected readonly loading = signal(true);
  protected readonly filter = signal<DealFilter>('all');
  protected readonly projectId = signal('');
  /** The deals read with the report */
  private readonly deals = signal<ZohoDeal[]>([]);
  private readonly states = signal<Record<string, number>>({});
  protected readonly figures = signal<DealFigures>({sales: 0, reserved: undefined, storno: undefined});
  protected readonly stock = signal(0);
  protected readonly projectIds = signal<string[]>([]);
  protected readonly updated = signal('');
  /** One empty bar until a report with deals is read */
  protected readonly bars = signal<ChartBar[]>([{name: String(this.i18n.transform('amg_loading')), count: 0}]);
  protected readonly page = signal(1);
  private readonly expanded = signal<ReadonlySet<ZohoDeal>>(new Set());

  protected readonly columns = COLUMNS;
  protected readonly pageSize = AMG_PAGE_SIZE;
  protected readonly pageSizeOptions = [AMG_PAGE_SIZE];

  /** The deals of the button and the project ID chosen */
  protected readonly listed = computed(() => dealsListed(this.deals(), this.filter(), this.projectId()));
  /** The state buttons with their counts; "Paid", "Booked" and "New" are the report's whatever the project ID */
  protected readonly stateButtons = computed(() => {
    const figures = this.figures();
    const states = this.states();
    const filter = this.filter();
    return ([
      ['all', 'amg_all', figures.sales],
      ['paid', 'amg_paid', states['Komplett abgerechnet']],
      ['booked', 'amg_booked', states['Gebucht']],
      ['reserved', 'amg_reserved', figures.reserved],
      ['new', 'amg_new', states['Neue Online Buchung']],
      ['storno', 'amg_storno', figures.storno],
    ] as const).map(([value, label, count]) => ({value, label, count, chosen: value === filter}));
  });
  /** The page's deals, each with its details under it where they are open */
  protected readonly entries = computed<ListEntry[]>(() => {
    const expanded = this.expanded();
    return pageOf(this.listed(), this.page()).flatMap(deal => {
      const open = expanded.has(deal);
      const icon = DEAL_STATE_ICONS[deal.state ?? ''] ?? null;
      const stateTitle = !icon ? '' : icon.raw ? deal.state ?? '' : String(this.i18n.transform(deal.state));
      const row: DealRow = {kind: 'row', deal, open, icon, stateTitle};
      return open
        ? [row, {kind: 'detail' as const, deal, icon, stateTitle, contacts: deal.contacts ?? [], products: deal.products ?? []}]
        : [row];
    });
  });
  protected readonly isDetail = (_: number, entry: ListEntry) => entry.kind === 'detail';
  /** A deal's row keeps its view (and the focus on its arrow) when its details open */
  protected readonly trackEntry = (_: number, entry: ListEntry) => entry.kind === 'row' ? entry.deal : entry;

  async ngOnInit(): Promise<void> {
    this.offerId = offerIdOf(this.route);
    if (!this.offerId) return;
    this.offer = offerOrNull(await this.offers.get(this.offerId, {}).catch(() => null));
    this.offerArticles = null;
    await this.loadBookings();
    this.juicebox.navigationEvent(amgCrumb(this.offer, this.language, String(this.i18n.transform('offer'))));
  }

  /**
   * Reads the offer's Zoho report (with `update` afresh from Zoho), then the offer's articles one by one: for a report
   * with deals their project IDs, and the stock of those of type `event`
   */
  async loadBookings(update?: boolean): Promise<void> {
    if (!this.offerId) return;
    const request = ++this.request;
    this.loading.set(true);
    const report = await this.zoho.getEventReport(this.offerId, undefined, update).catch(() => null);
    if (request !== this.request) return;
    if (!report) {
      this.loading.set(false);
      return;
    }
    const deals = report.deals ?? [];
    const articles = await this.readArticles();
    if (request !== this.request) return;
    this.updated.set(reportTime(report.updated));
    this.stock.set(eventsStock(articles));
    if (!deals.length) {
      this.showDeals([]);
      this.states.set({});
      this.figures.set({sales: 0, reserved: 0, storno: 0});
      this.projectIds.set([]);
    } else {
      const states = report.states ?? {};
      this.showDeals(deals);
      this.states.set(states);
      this.figures.set(reportFigures(states));
      this.projectIds.set(articleProjectIds(articles));
      this.bars.set(chartBars(report.products));
    }
    this.loading.set(false);
  }

  /**
   * Narrows the deals by the button and the project ID chosen, from the list's first page. A changed project ID works
   * the figures out from that project's deals and the stock from its event articles; clearing it reads the report again.
   */
  async applyFilters(change: {filter?: DealFilter; projectId?: string}): Promise<void> {
    if (change.filter) this.filter.set(change.filter);
    this.page.set(1);
    this.expanded.set(new Set());
    if (change.projectId === undefined) return;
    this.projectId.set(change.projectId);
    if (!change.projectId) {
      await this.loadBookings();
      return;
    }
    const request = ++this.request;
    this.loading.set(true);
    this.figures.set(projectFigures(this.deals(), change.projectId));
    const articles = await this.readArticles();
    if (request !== this.request) return;
    this.stock.set(eventsStock(articles, change.projectId));
    this.loading.set(false);
  }

  protected chooseFilter(filter: DealFilter): void {
    if (filter === this.filter()) return;
    void this.applyFilters({filter});
  }

  protected chooseProjectId(projectId: string | null): void {
    void this.applyFilters({projectId: projectId ?? ''});
  }

  /** "Update": "All" and no project ID, an empty list and chart, and the report read afresh from Zoho */
  protected async updateBookings(): Promise<void> {
    this.filter.set('all');
    this.projectId.set('');
    this.showDeals([]);
    this.bars.set([]);
    await this.loadBookings(true);
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
  }

  /** Opens or closes the deal's details under its row; several can be open */
  protected toggle(deal: ZohoDeal): void {
    this.expanded.update(open => {
      const next = new Set(open);
      if (!next.delete(deal)) next.add(deal);
      return next;
    });
  }

  /** The deal's details dialog, titled with the customer's name */
  protected openDetails(deal: ZohoDeal): void {
    this.dialog.open<DealDetailsDialogComponent, ZohoDeal>(DealDetailsDialogComponent, {data: deal, width: '800px'});
  }

  /** The deal in Zoho, in a new browser tab */
  protected openZoho(deal: ZohoDeal): void {
    window.open(deal.url, '_blank');
  }

  private showDeals(deals: ZohoDeal[]): void {
    this.deals.set(deals);
    this.page.set(1);
    this.expanded.set(new Set());
  }

  /** The offer's articles, read together and kept for the page; one that cannot be read is left out */
  private async readArticles(): Promise<Article[]> {
    if (this.offerArticles) return this.offerArticles;
    const results = await Promise.all((this.offer?.articles ?? []).map(id => this.articles.get(id).catch(() => null)));
    const articles = results.flatMap(result => result?.success && result.payload ? [result.payload] : []);
    this.offerArticles = articles;
    return articles;
  }

}
