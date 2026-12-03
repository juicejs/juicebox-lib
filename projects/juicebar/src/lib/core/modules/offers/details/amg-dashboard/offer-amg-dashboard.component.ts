import {CdkTableModule} from '@angular/cdk/table';
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  ColumnConfig,
  DataTableComponent,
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
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {
  AMG_PAGE_SIZE,
  amgCrumb,
  AmgStateIcon,
  BOOKING_ICONS,
  customerName,
  formatAmgDate,
  guestRole,
  offerOrNull,
  pageOf,
  SERVICE_ICONS,
} from './amg-dashboard-shared';
import {
  AdditionalArticle,
  DashboardBooking,
  DashboardFilterResult,
  DashboardPlaces,
  DashboardReport,
  DashboardState,
} from './amg-dashboard.types';
import {AmgGaugeComponent} from './gauge/amg-gauge.component';

/** A guest's cells in a booking's details */
interface GuestCells {
  name: string;
  role: string;
  email: string;
  mobile: string;
  address: string;
  birthdate: string;
  nationality: string;
  language: string;
  allergies: string;
  sanction: string;
  sanctionTime: string;
}

/** A booked service's cells in a booking's details */
interface ServiceCells {
  icon: AmgStateIcon | null;
  status: string;
  name: string;
  places: number | string;
  price: number | string;
}

/** A booking's row in the list */
interface BookingRow {
  kind: 'row';
  booking: DashboardBooking;
  open: boolean;
  icon: AmgStateIcon | null;
  stateTitle: string;
  manual: boolean;
  customer: string;
}

/** A booking's details, the row under its own */
interface BookingDetail {
  kind: 'detail';
  booking: DashboardBooking;
  guests: GuestCells[];
  services: ServiceCells[];
}

type ListEntry = BookingRow | BookingDetail;

/** The places of the report, or of the project ID and event code chosen */
interface Places {
  booked: number;
  option: number;
  canceled: number;
}

function placesOf(data: DashboardPlaces | undefined): Places {
  return {booked: data?.booked_places ?? 0, option: data?.option_places ?? 0, canceled: data?.canceled_places ?? 0};
}

/** The bookings' columns, in the old order (its second "Source" column left out) */
const COLUMNS = ['details', 'state', 'source', 'guests', 'customer', 'address', 'email', 'phone', 'amount', 'actions'];

/**
 * AMG's dashboard of an offer's bookings ("AMG ABM Dashboard"): gauges of the booked, reserved and cancelled places and
 * the waiting list, the places booked of the offer's articles that are not events, and the bookings with their guests
 * and services, narrowed by state, project ID and event code together. Everything is read from AMG's dashboard
 * service; the page changes nothing.
 */
@Component({
  selector: 'app-offer-amg-dashboard',
  templateUrl: './offer-amg-dashboard.component.html',
  styleUrl: './offer-amg-dashboard.component.scss',
  imports: [
    CdkTableModule,
    CardComponent,
    DataTableComponent,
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
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class OfferAmgDashboardComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  private offerId: string | null = null;
  /** Counts the reads, so a slower earlier answer cannot replace a later one */
  private request = 0;
  /** The bookings last read with the report, which the filters narrow */
  private originalRows: DashboardBooking[] = [];
  /** The report's waiting list, shown again where no project ID or event code is chosen */
  private reportWaitingList = 0;

  protected readonly loading = signal(true);
  protected readonly state = signal<DashboardState>('all');
  protected readonly projectId = signal('');
  protected readonly eventCode = signal('');
  protected readonly rows = signal<DashboardBooking[]>([]);
  protected readonly projectIds = signal<string[]>([]);
  protected readonly eventCodes = signal<string[]>([]);
  private readonly updated = signal<string | Date | null>(null);
  protected readonly places = signal<Places>({booked: 0, option: 0, canceled: 0});
  protected readonly totalStock = signal(0);
  protected readonly waitingList = signal(0);
  private readonly additionalArticles = signal<AdditionalArticle[]>([]);
  protected readonly page = signal(1);
  private readonly expanded = signal<ReadonlySet<DashboardBooking>>(new Set());

  protected readonly columns = COLUMNS;
  protected readonly pageSize = AMG_PAGE_SIZE;
  protected readonly pageSizeOptions = [AMG_PAGE_SIZE];
  protected readonly articleColumns: ColumnConfig[] = [
    {key: 'name', label: String(this.i18n.transform('article'))},
    {key: 'type', label: String(this.i18n.transform('type')), width: '140px'},
    {key: 'places', label: String(this.i18n.transform('places')), width: '100px'},
  ];

  protected readonly updatedText = computed(() => formatAmgDate(this.updated(), 'dd.MM.yy - HH:mm:ss'));
  /** The state buttons, each with its count: "All" the sum of the other three */
  protected readonly stateButtons = computed(() => {
    const places = this.places();
    const state = this.state();
    return ([
      ['all', 'amg_all', places.booked + places.option + places.canceled],
      ['booked', 'amg_booked', places.booked],
      ['optional', 'amg_option', places.option],
      ['cancelled', 'amg_canceled', places.canceled],
    ] as const).map(([value, label, count]) => ({value, label, count, chosen: value === state}));
  });
  /** The offer's articles that are not events, by their name in the admin's language */
  protected readonly articleRows = computed(() => this.additionalArticles().map(article => ({
    name: article.name?.[this.language] ?? '',
    type: article.type ?? '',
    places: article.places ?? '',
  })));
  /** The page's bookings, each with its details under it where they are open */
  protected readonly entries = computed<ListEntry[]>(() => {
    const expanded = this.expanded();
    return pageOf(this.rows(), this.page()).flatMap(booking => {
      const open = expanded.has(booking);
      const row = this.row(booking, open);
      return open ? [row, this.detail(booking)] : [row];
    });
  });
  /** The details' row is shown for a detail entry */
  protected readonly isDetail = (_: number, entry: ListEntry) => entry.kind === 'detail';
  /** A booking's row keeps its view (and the focus on its arrow) when its details open */
  protected readonly trackEntry = (_: number, entry: ListEntry) => entry.kind === 'row' ? entry.booking : entry;

  async ngOnInit(): Promise<void> {
    this.offerId = offerIdOf(this.route);
    if (!this.offerId) return;
    const offer = offerOrNull(await this.offers.get(this.offerId, {}).catch(() => null));
    await this.loadBookings();
    this.juicebox.navigationEvent(amgCrumb(offer, this.language, String(this.i18n.transform('offer'))));
  }

  /** Reads AMG's dashboard report of the offer; with `update` the backend builds it afresh */
  async loadBookings(update?: boolean): Promise<void> {
    if (!this.offerId) return;
    const request = ++this.request;
    this.loading.set(true);
    // A refused or failed read ends the same way: the error shows and the spinner stops
    const result = await this.offers.getDashboardReport(this.offerId, update).catch(() => null);
    if (request !== this.request) return;
    if (!result?.success) {
      this.juicebox.showToast('error', String(this.i18n.transform('amg_bookings_error')));
      this.loading.set(false);
      return;
    }
    const payload: DashboardReport = result.payload ?? {report: {}};
    const report = payload.report ?? {};
    this.originalRows = report.bookings ?? [];
    this.showRows(this.originalRows);
    this.projectIds.set((payload.project_ids ?? []).map(String));
    this.eventCodes.set((payload.event_codes ?? []).map(String));
    this.updated.set(report.updated ?? null);
    this.places.set(placesOf(report.chart_data));
    this.additionalArticles.set(report.additional_articles ?? []);
    this.totalStock.set(payload.total_stock ?? 0);
    this.reportWaitingList = payload.waiting_list_count ?? 0;
    this.waitingList.set(this.reportWaitingList);
    this.juicebox.showToast('success', String(this.i18n.transform('amg_all_data_loaded')));
    this.loading.set(false);
  }

  /**
   * The bookings of the state, project ID and event code chosen, from the list's first page. With "All" and neither
   * choice the report is read again; otherwise the dashboard service filters the bookings last read, and counts the
   * places and stock of the project ID and event code. With either choice the waiting list is counted again.
   */
  async applyFilters(): Promise<void> {
    const state = this.state();
    const projectId = this.projectId() || null;
    const eventCode = this.eventCode() || null;
    if (state === 'all' && !projectId && !eventCode) {
      await this.loadBookings();
      return;
    }
    if (!this.offerId) return;
    const request = ++this.request;
    this.loading.set(true);
    const result = await this.offers.filterStates(this.originalRows, state, projectId, eventCode, this.offerId).catch(() => null);
    if (request !== this.request) return;
    if (!result?.success) {
      this.loading.set(false);
      return;
    }
    const payload: DashboardFilterResult = result.payload ?? {};
    this.showRows(payload.bookings ?? []);
    this.additionalArticles.set(payload.additional_articles ?? []);
    this.places.set(placesOf(payload.chart_data));
    this.totalStock.set(payload.total_stock ?? 0);
    if (projectId || eventCode) {
      const waiting = await this.offers.calculateWaitingList(this.offerId, projectId, eventCode).catch(() => null);
      if (request !== this.request) return;
      if (waiting?.success) this.waitingList.set(waiting.payload?.waiting_list_count ?? 0);
    } else {
      this.waitingList.set(this.reportWaitingList);
    }
    this.loading.set(false);
  }

  protected chooseState(state: DashboardState): void {
    if (state === this.state()) return;
    this.state.set(state);
    void this.applyFilters();
  }

  protected chooseProjectId(projectId: string | null): void {
    this.projectId.set(projectId ?? '');
    void this.applyFilters();
  }

  protected chooseEventCode(eventCode: string | null): void {
    this.eventCode.set(eventCode ?? '');
    void this.applyFilters();
  }

  /** "Update": "All" and no choices, an empty list, and the report built afresh; no filter runs */
  protected async updateBookings(): Promise<void> {
    this.state.set('all');
    this.projectId.set('');
    this.eventCode.set('');
    this.showRows([]);
    await this.loadBookings(true);
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
  }

  /** Opens or closes the booking's details under its row; several can be open */
  protected toggle(booking: DashboardBooking): void {
    this.expanded.update(open => {
      const next = new Set(open);
      if (!next.delete(booking)) next.add(booking);
      return next;
    });
  }

  /** The booking's customer page in a new browser tab, under `/backend` except on localhost */
  protected openBooking(booking: DashboardBooking): void {
    const path = `/main/bookings/details/${booking._id}/customer`;
    window.open(window.location.hostname === 'localhost' ? path : `/backend${path}`, '_blank');
  }

  /** New rows, from the first page, with no details open */
  private showRows(rows: DashboardBooking[]): void {
    this.rows.set(rows);
    this.page.set(1);
    this.expanded.set(new Set());
  }

  private row(booking: DashboardBooking, open: boolean): BookingRow {
    return {
      kind: 'row',
      booking,
      open,
      icon: BOOKING_ICONS[booking.icon ?? ''] ?? null,
      stateTitle: booking.state ? String(this.i18n.transform(booking.state)) : '',
      manual: !!booking.manual,
      customer: customerName(booking),
    };
  }

  private detail(booking: DashboardBooking): BookingDetail {
    const internalParticipant = String(this.i18n.transform('internal_participant'));
    return {
      kind: 'detail',
      booking,
      guests: (booking.guests ?? []).map(guest => ({
        name: guest?.name ?? '',
        role: guestRole(guest ?? {}, internalParticipant),
        email: guest?.email ?? '',
        mobile: guest?.mobile ?? '',
        address: guest?.address ?? '',
        birthdate: formatAmgDate(guest?.birthdate, 'dd.MM.yyyy'),
        nationality: guest?.nationality ?? '',
        language: guest?.language ?? '',
        allergies: guest?.allergies ?? '',
        sanction: String(this.i18n.transform(guest?.sanction_list?.approved ? 'amg_ok' : 'amg_unverified')),
        sanctionTime: formatAmgDate(guest?.sanction_list?.timestamp, 'dd.MM.yyyy - HH:mm'),
      })),
      services: (booking.services ?? []).map(service => ({
        icon: SERVICE_ICONS[service.status ?? ''] ?? null,
        status: service.status ?? '',
        name: service.name ? String(this.i18n.transform(service.name)) : '',
        places: service.places ?? '',
        price: service.price ?? '',
      })),
    };
  }
}
