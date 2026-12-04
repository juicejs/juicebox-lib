import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogService,
  IconComponent,
  } from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {moved, storedOrder} from '../../../offers/details/articles/offer-article-rows';
import {textIn, textInLanguage} from '../../../offers/offers-shared';
import {OffersService} from '../../../offers/offers.service';
import {Offer} from '../../../offers/offers.types';
import {billboardIdOf, BILLBOARDS_URL} from '../../billboards-shared';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {AddOfferDialogComponent, AddOfferDialogData} from './add-offer-dialog.component';

/** A listed offer: its id, its name and whether it shows struck through */
export interface BillboardOfferRow {
  _id: string;
  /** In the admin's language, else in its first language */
  name: string;
  /** Not public, or ended */
  struck: boolean;
}

/** An offer has ended where its end date lies before the present moment */
export function offerEnded(offer: Offer, now = Date.now()): boolean {
  if (!offer.endDate) return false;
  return new Date(offer.endDate).getTime() < now;
}

/**
 * The Offers tab of an opened billboard: its offers in the billboard's order, by name, struck through unless public and
 * not ended. The arrows move an offer and store the order, the bin takes one out at once, and "Add" opens "Add Offer".
 * Nothing checks a permission, asks first or shows a notice.
 */
@Component({
  selector: 'app-billboard-events',
  templateUrl: './billboard-events.component.html',
  styleUrl: './billboard-events.component.scss',
  imports: [DataTableComponent, CellDefDirective, ButtonComponent, IconComponent, BillboardsTranslationPipe],
  providers: [BillboardsTranslationPipe],
})
export class BillboardEventsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly billboards = inject(BillboardsService);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  private readonly billboardId = billboardIdOf(this.route);

  /** "Index", "Name" and "Action"; no header sorts */
  protected readonly columns: ColumnConfig[] = [
    {key: 'index', label: String(this.i18n.transform('Index')), width: '100px', ellipsis: false},
    {key: 'name', label: String(this.i18n.transform('name')), listRole: 'name'},
    {key: 'action', label: String(this.i18n.transform('action')), width: '120px', ellipsis: false, listRole: 'actions'},
  ];
  /** Until the list is read: the table shows a spinner instead of "No data to display" */
  protected readonly loading = signal(true);
  protected readonly rows = signal<BillboardOfferRow[]>([]);

  /** The id of the billboard as read; none where it cannot be read */
  private readId: string | null = null;
  /** The billboard's whole `offers` list as last read or stored, the offers that cannot be read among them */
  private billboardOffers: string[] = [];
  /** Counts the listings, so a slower older one can't replace a newer one */
  private request = 0;
  /** The moves, stored one after another */
  private moving: Promise<void> = Promise.resolve();
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    // "Add" stands above the list, on for every staff member
    this.juicebox.setActionButtons([
      {title: this.i18n.transform('add'), type: 'btn', callback: () => this.add()},
    ]);
    if (!this.billboardId) return this.loading.set(false);
    const result = await this.billboards.get(this.billboardId).catch(() => null);
    const billboard = result?.success ? result.payload : null;
    // Where the billboard cannot be read, no offer is read and no breadcrumb is set
    if (!billboard?._id || this.destroyed) return this.loading.set(false);
    this.readId = billboard._id;
    this.billboardOffers = (billboard.offers ?? []).map(String);
    // An "Add" that lists again before this listing ends takes its place; the breadcrumb is set either way
    await this.list(this.billboardOffers);
    if (this.destroyed) return;
    this.juicebox.navigationEvent({
      location: this.i18n.transform('billboards'),
      subject: textInLanguage(billboard.title, this.language),
      link: BILLBOARDS_URL,
    });
  }

  /**
   * An arrow moves the offer a place up (the first to the end) or down (the last to the top); then `updateBillboard`
   * stores the billboard's whole `offers`: the listed offers in their new order, in the places the listed ones held, and
   * an offer that is not listed (it cannot be read) kept in its place. The billboard is read again; the list is not.
   */
  move(row: BillboardOfferRow, direction: 'up' | 'down'): void {
    const billboardId = this.readId;
    if (!billboardId) return;
    const rows = this.rows();
    this.rows.set(moved(rows, rows.indexOf(row), direction));
    // One after another, each storing the list as it is when its turn comes (a removal since is not stored back)
    this.moving = this.moving
      .then(() => this.storeOrder(billboardId, this.rows().map(offer => offer._id)))
      .catch(() => undefined);
  }

  /** The bin: off the list at once, without a question; then `deleteOffer`, whose answer is not looked at */
  remove(row: BillboardOfferRow): void {
    const billboardId = this.readId;
    if (!billboardId) return;
    this.rows.update(rows => rows.filter(listed => listed !== row));
    // Out of the billboard's list at once, so a move waiting in the queue does not store it again: the list keeps as
    // many copies of the offer as are still listed (an offer held twice keeps the other one)
    const without = () => {
      let kept = this.rows().filter(listed => listed._id === row._id).length;
      this.billboardOffers = this.billboardOffers.filter(id => id !== row._id || kept-- > 0);
    };
    without();
    // In the moves' queue, after the moves clicked before it; again out of the list a move read back meanwhile
    this.moving = this.moving
      .then(() => {
        without();
        return this.billboards.removeOffer(billboardId, row._id);
      })
      .then(() => undefined, () => undefined);
  }

  /** "Add Offer": a click outside and Escape leave it open; its "Add" hands back the billboard's offers to list */
  protected add(): void {
    const id = this.readId ?? this.billboardId;
    if (!id) return;
    const data: AddOfferDialogData = {billboardId: id};
    const dialogRef = this.dialog.open<AddOfferDialogComponent, AddOfferDialogData>(AddOfferDialogComponent,
      {data, disableClose: true, closeOnEscape: false});
    (dialogRef.componentInstance as AddOfferDialogComponent | null)?.added.subscribe(offers => {
      // The tab's own list, followed by those it does not hold yet: a dialog that could not read the billboard hands
      // back only the chosen ones, and the billboard's other offers must not be lost
      const held = new Set(this.billboardOffers);
      this.billboardOffers = [...this.billboardOffers, ...offers.map(String).filter(id => !held.has(id))];
      void this.list(this.billboardOffers);
    });
  }

  /** Stores the order and reads the billboard again, whose `offers` the next move works on */
  private async storeOrder(billboardId: string, listed: string[]): Promise<void> {
    const offers = storedOrder(this.billboardOffers, listed);
    this.billboardOffers = offers;
    await this.billboards.updateBillboard(billboardId, {offers});
    const result = await this.billboards.get(billboardId);
    if (result?.success && result.payload) this.billboardOffers = (result.payload.offers ?? []).map(String);
  }

  /**
   * Each offer read, one after another, and listed in the order given; one that cannot be read is left out. False
   * where a newer listing replaced this one.
   */
  private async list(ids: string[]): Promise<boolean> {
    const request = ++this.request;
    this.loading.set(true);
    const rows: BillboardOfferRow[] = [];
    for (const id of ids) {
      const offer = await this.offers.get(id).catch(() => null);
      if (request !== this.request || this.destroyed) return false;
      if (!offer?._id) continue;
      rows.push({_id: offer._id, name: textIn(offer.name, this.language), struck: !offer.public || offerEnded(offer)});
    }
    if (request !== this.request || this.destroyed) return false;
    this.rows.set(rows);
    this.loading.set(false);
    return true;
  }
}
