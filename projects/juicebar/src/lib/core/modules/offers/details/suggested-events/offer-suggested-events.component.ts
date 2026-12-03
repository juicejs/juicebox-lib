import {Component, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {ButtonComponent, CardComponent} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {amgCrumb, offerOrNull} from '../amg-dashboard/amg-dashboard-shared';
import {AmgPickListsComponent, PickItem} from '../vehicles/pick-lists/amg-pick-lists.component';
import {chosenInOrder} from '../vehicles/offer-vehicles.component';

/** The offers are read this many at a time, until all are read */
const READ_PAGE_SIZE = 100;

/**
 * The events an offer suggests ("Suggested Events"): chosen from the organisation's public offers that are not
 * archived, in the order staff drag them to. Kept in the offer's attribute `suggested_events`.
 */
@Component({
  selector: 'app-offer-suggested-events',
  templateUrl: './offer-suggested-events.component.html',
  styleUrl: './offer-suggested-events.component.scss',
  imports: [CardComponent, ButtonComponent, PromiseButtonDirective, AmgPickListsComponent, OffersTranslationPipe],
  providers: [OffersTranslationPipe],
})
export class OfferSuggestedEventsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  private readonly language = this.juicebox.getLanguage();

  protected readonly offer = signal<Offer | null>(null);
  /** The offers not chosen */
  protected readonly available = signal<PickItem[]>([]);
  /** The offers chosen, in their order */
  protected readonly chosen = signal<PickItem[]>([]);
  protected readonly savePromise = signal<Promise<void> | null>(null);
  /** Off without `offers:role#updated` */
  protected readonly saveDisabled = !this.juicebox.hasPermission('offers:role#updated');

  async ngOnInit(): Promise<void> {
    const id = offerIdOf(this.route);
    if (!id) return;
    const offer = offerOrNull(await this.offers.get(id, {}));
    const events = await this.readEvents();
    this.juicebox.navigationEvent(amgCrumb(offer, this.language, String(this.i18n.transform('offer'))));
    if (!offer) return;

    const items = events.map(event => ({id: String(event._id), label: String(this.autoLanguage.transform(event.name))}));
    const chosen = chosenInOrder(items, offer.attributes?.['suggested_events']);
    this.chosen.set(chosen);
    this.available.set(items.filter(item => !chosen.includes(item)));
    this.offer.set(offer);
  }

  /** Stores the offers chosen, in their order, as the offer's `suggested_events` */
  save(): void {
    this.savePromise.set(this.store());
  }

  private async store(): Promise<void> {
    const offer = this.offer();
    if (!offer) return;
    const attributes = {...(offer.attributes ?? {}), suggested_events: this.chosen().map(item => item.id)};
    // The page holds what it sent, as the old one did
    this.offer.set({...offer, attributes});
    const result = await this.offers.updateOffer(offer._id, {attributes});
    if (!result?.success) {
      this.juicebox.showToast('error', String(this.i18n.transform('amg_suggested_events_not_saved')));
      return;
    }
    this.juicebox.showToast('success', String(this.i18n.transform('amg_suggested_events_saved')));
  }

  /** Of all the organisation's offers that are not archived, the most recently created first, those that are public */
  private async readEvents(): Promise<Offer[]> {
    const offers: Offer[] = [];
    for (let page = 0; ; page++) {
      const data = await this.offers.fetchOffers(page, READ_PAGE_SIZE, {});
      const items: Offer[] = data?.offers ?? [];
      offers.push(...items);
      if (items.length < READ_PAGE_SIZE || offers.length >= (data?.count ?? 0)) break;
    }
    return offers.filter(offer => offer.public && !offer.archived);
  }
}
