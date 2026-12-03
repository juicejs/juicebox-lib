import {Component, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {MediaComponent} from '../../../../shared/components/media/media.component';
import {MediaFile, MediaRecord, MediaUpdate} from '../../../../shared/components/media/media.types';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {offerCrumb, readOffer} from '../details-tab/offer-crumb';

/**
 * The Media tab: the offer's files under the media collection `offers`, in the shared media component. An upload is
 * added to the offer, an edit saved on it, a removal taken off it and a move stored as the files' new order; the offer
 * is read again after each.
 */
@Component({
  selector: 'app-offer-media',
  templateUrl: './offer-media.component.html',
  styleUrl: './offer-media.component.scss',
  imports: [MediaComponent],
  providers: [OffersTranslationPipe],
})
export class OfferMediaComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);

  protected readonly offerId = offerIdOf(this.route);
  protected readonly record = signal<MediaRecord | null>(null);
  /** Counts the readings of the offer, so a slower older one can't replace a newer one */
  private request = 0;

  async ngOnInit(): Promise<void> {
    if (!this.offerId) return;
    const offer = await this.reload();
    this.juicebox.navigationEvent(offerCrumb(offer, this.juicebox.getLanguage(), this.i18n.transform('offer')));
  }

  /** "Image was added" shows whatever the backend answered */
  async mediaAdded(file: MediaFile): Promise<void> {
    if (!this.offerId) return;
    await this.offers.addMedia(this.offerId, file);
    this.juicebox.showToast('success', this.i18n.transform('image_was_added'));
    await this.reload();
  }

  /** No notice */
  async mediaRemoved(file: MediaFile): Promise<void> {
    if (!this.offerId) return;
    await this.offers.removeMedia(this.offerId, file);
    await this.reload();
  }

  /** A refusal shows the backend's error as it is, and the offer is not read again */
  async mediaUpdated({reference, data}: MediaUpdate): Promise<void> {
    if (!this.offerId) return;
    const result = await this.offers.updateMedia(this.offerId, reference, data);
    if (!result?.success) {
      this.juicebox.showToast('error', result?.error);
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('media_was_updated'));
    await this.reload();
  }

  /** The files in their new order, as the offer's files; no notice */
  async mediaSorted(files: MediaFile[]): Promise<void> {
    if (!this.offerId) return;
    await this.offers.updateOffer(this.offerId, {media: files});
    await this.reload();
  }

  private async reload(): Promise<ReturnType<typeof readOffer>> {
    const request = ++this.request;
    const offer = readOffer(await this.offers.get(this.offerId as string).catch(() => null));
    // The offer keeps its files (typed as ids in `Offer`)
    if (request === this.request && offer) this.record.set({media: offer.media as unknown as MediaFile[]});
    return offer;
  }
}
