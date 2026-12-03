import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  PageEvent,
  ProgressSpinnerComponent,
} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {offerCrumb, readOffer} from '../details-tab/offer-crumb';
import {OfferVisitor, OfferVisitors} from './offer-visitors.types';

/** The rows the list shows to a page */
const VISITORS_PAGE_SIZE = 10;

/** A visitor with its place in the list, as one customer can be a row for each of the offer's articles */
interface VisitorRow extends OfferVisitor {
  rowIndex: number;
}

/**
 * The Visitors tab: the customers who bought the offer's articles, with how many they bought, as the backend gathers
 * them. They are read once, all at once, and shown ten to a page; the tab changes nothing.
 */
@Component({
  selector: 'app-offer-visitors',
  templateUrl: './offer-visitors.component.html',
  styleUrl: './offer-visitors.component.scss',
  imports: [DataTableComponent, CellDefDirective, ProgressSpinnerComponent],
  providers: [OffersTranslationPipe],
})
export class OfferVisitorsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly offerId = offerIdOf(this.route);

  protected readonly pageSize = VISITORS_PAGE_SIZE;
  protected readonly pageSizeOptions = [VISITORS_PAGE_SIZE];
  /** The old edit and deactivate buttons had no action behind them: "Actions" stays empty */
  protected readonly columns: ColumnConfig[] = [
    {key: 'name', label: this.i18n.transform('name')},
    {key: 'asset', label: this.i18n.transform('asset')},
    {key: 'quantity', label: this.i18n.transform('quantity')},
    {key: 'details', label: this.i18n.transform('details')},
    {key: 'actions', label: this.i18n.transform('actions'), ellipsis: false},
  ];
  /** The spinner shows in place of the page buttons while the visitors are read */
  protected readonly loading = signal(true);
  /** The page buttons show once the visitors are read */
  protected readonly loaded = signal(false);
  private readonly visitors = signal<VisitorRow[]>([]);
  protected readonly count = signal(0);
  protected readonly pageIndex = signal(0);
  protected readonly rows = computed(() => {
    const start = this.pageIndex() * VISITORS_PAGE_SIZE;
    return this.visitors().slice(start, start + VISITORS_PAGE_SIZE);
  });
  /** The row clicked last is marked */
  protected readonly marked = signal<number | null>(null);

  async ngOnInit(): Promise<void> {
    if (!this.offerId) {
      this.loading.set(false);
      return;
    }
    const offer = readOffer(await this.offers.get(this.offerId, {}).catch(() => null));
    await this.fetchVisitors(this.offerId);
    this.juicebox.navigationEvent(offerCrumb(offer, this.juicebox.getLanguage(), this.i18n.transform('offer')));
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
  }

  protected mark(row: VisitorRow): void {
    this.marked.set(row.rowIndex);
  }

  /** Every visitor at once (page 0, page size 100, which the backend doesn't apply); none where they can't be read */
  private async fetchVisitors(offerId: string): Promise<void> {
    const result: OfferVisitors | null = await this.offers.getOfferVisitors(0, 100, offerId).catch(() => null);
    this.loading.set(false);
    if (!result || !Array.isArray(result.owners)) return;
    this.visitors.set(result.owners.map((visitor, rowIndex) => ({...visitor, rowIndex})));
    this.count.set(result.count ?? result.owners.length);
    this.loaded.set(true);
  }
}
