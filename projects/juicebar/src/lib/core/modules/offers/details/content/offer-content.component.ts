import {HttpResponse} from '@angular/common/http';
import {Component, computed, DestroyRef, inject, OnInit, signal, WritableSignal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {AngularEditorConfig, UploadResponse} from '@kolkov/angular-editor';
import {Observable} from 'rxjs';
import {ButtonComponent, RichTextEditorComponent} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {offerCrumb, readOffer} from '../details-tab/offer-crumb';
import {OFFER_EDITOR_CONFIG, OfferEditorImageService} from './offer-editor-image.service';

/** How long the note above an editor shows after its Save */
const NOTE_MS = 3000;

/** A text kept per language; anything else as no text yet */
function perLanguage(texts: unknown): Record<string, string> {
  return texts && typeof texts === 'object' ? {...texts as Record<string, string>} : {};
}

/**
 * The Content tab: the offer's description and its additional information in the admin's language, each in its own
 * rich text editor with its own Save. Images put into either text go to the offer's editor image route. A Save shows
 * its note above the editor for 3 seconds; the tab is not read again.
 */
@Component({
  selector: 'app-offer-content',
  templateUrl: './offer-content.component.html',
  styleUrl: './offer-content.component.scss',
  imports: [FormsModule, RichTextEditorComponent, ButtonComponent, OffersTranslationPipe],
  providers: [OffersTranslationPipe],
})
export class OfferContentComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly images = inject(OfferEditorImageService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  private readonly offerId = offerIdOf(this.route);

  protected readonly editorConfig: AngularEditorConfig = {...OFFER_EDITOR_CONFIG, upload: (file: File) => this.uploadImage(file)};
  /** Both Save buttons are off without `offers:role#update` */
  protected readonly canUpdate = !!this.juicebox.hasPermission('offers:role#update');
  protected readonly loaded = signal(false);
  /** The editors' texts */
  protected readonly description = signal('');
  protected readonly information = signal('');
  /** The texts as read, then as saved last: leaving with another text asks first */
  private readonly savedDescription = signal('');
  private readonly savedInformation = signal('');
  /** "Description saved" and `additional_information_saved` above the editors */
  protected readonly descriptionNote = signal(false);
  protected readonly informationNote = signal(false);
  /** While either text is saving, both Save buttons spin and are off */
  private readonly running = signal(0);
  protected readonly saving = computed(() => this.running() > 0);

  /** A Save does nothing until its editor's text was changed since the tab opened */
  private descriptionEdited = false;
  private informationEdited = false;
  /** The offer's texts in every language, as read and saved since */
  private descriptions: Record<string, string> = {};
  private additionalInfo: Record<string, string> = {};
  private readonly timers = new Map<WritableSignal<boolean>, ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach(timer => clearTimeout(timer)));
  }

  async ngOnInit(): Promise<void> {
    if (!this.offerId) return;
    const offer = readOffer(await this.offers.get(this.offerId).catch(() => null));
    this.descriptions = perLanguage(offer?.description);
    this.additionalInfo = perLanguage(offer?.attributes?.['additional_info']);
    const description = this.descriptions[this.language] ?? '';
    const information = this.additionalInfo[this.language] ?? '';
    this.description.set(description);
    this.savedDescription.set(description);
    this.information.set(information);
    this.savedInformation.set(information);
    this.loaded.set(true);
    this.juicebox.navigationEvent(offerCrumb(offer, this.language, this.i18n.transform('offer')));
  }

  /** For the unsaved changes guard */
  hasUnsavedChanges(): boolean {
    return this.description() !== this.savedDescription() || this.information() !== this.savedInformation();
  }

  protected onDescription(text: string): void {
    this.description.set(text);
    this.descriptionEdited = true;
  }

  protected onInformation(text: string): void {
    this.information.set(text);
    this.informationEdited = true;
  }

  /** The description with every language, the admin's language's replaced; the note shows whatever the backend answered */
  async changeDescription(): Promise<void> {
    if (!this.descriptionEdited || !this.offerId || this.saving()) return;
    const text = this.description();
    const description = {...this.descriptions, [this.language]: text};
    const answer = await this.run(this.offers.updateOffer(this.offerId, {description}));
    // Only a save the backend accepted counts: after a failed one, leaving still asks (owner's ruling, 2026-12-03)
    if (answer?.success) {
      this.descriptions = description;
      this.savedDescription.set(text);
    }
    this.showNote(this.descriptionNote);
  }

  /** Only `additional_info`, with every language, the admin's language's replaced: the offer's other attributes stay as stored */
  async changeInformation(): Promise<void> {
    if (!this.informationEdited || !this.offerId || this.saving()) return;
    const text = this.information();
    const additionalInfo = {...this.additionalInfo, [this.language]: text};
    const answer = await this.run(this.offers.updateAttributes(this.offerId, {additional_info: additionalInfo}));
    if (answer?.success) {
      this.additionalInfo = additionalInfo;
      this.savedInformation.set(text);
    }
    this.showNote(this.informationNote);
  }

  /** An image put into either text, uploaded to the offer's editor image route */
  uploadImage(file: File): Observable<HttpResponse<UploadResponse>> {
    return this.images.uploadImage(file, this.offerId ?? '');
  }

  /** The backend's answer; none where the request failed. The note shows whatever the backend answered. */
  private async run(request: Promise<unknown>): Promise<{success?: boolean} | null> {
    this.running.update(count => count + 1);
    try {
      return (await request) as {success?: boolean} | null;
    } catch {
      return null;
    } finally {
      this.running.update(count => count - 1);
    }
  }

  private showNote(note: WritableSignal<boolean>): void {
    clearTimeout(this.timers.get(note));
    note.set(true);
    this.timers.set(note, setTimeout(() => note.set(false), NOTE_MS));
  }
}
