import {Component, computed, DestroyRef, inject, OnInit, signal, WritableSignal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {ButtonComponent, CardComponent, FormFieldComponent, InputDirective, LabelComponent} from '../../../../../ui-components';
import {HasPermissionDirective} from '../../../../shared/directives/HasPermissionDirective';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {amgCrumb, offerOrNull} from '../amg-dashboard/amg-dashboard-shared';
import {
  AMG_FORMS,
  AmgContentKey,
  AmgFormKey,
  contentToSave,
  downloadDetails,
  DOWNLOAD_TYPES,
  shortFileName,
  textOf,
} from './amg-contents-shared';
import {AmgContentsService} from './amg-contents.service';

/** How long a notice above a form shows, as on the old page */
const NOTICE_TIME = 3000;

type TextsGroup = FormGroup<Record<string, FormControl<string>>>;

/**
 * AMG's website contents of an offer ("AMG Contents"): a top, a bottom, an additional top and an additional bottom
 * content, each with its texts and a file to download, and a banner. The texts are kept in the offer's attributes in the
 * admin's language; each form's "Save" stores the attributes as the page holds them, every form's changes included. A
 * download is uploaded as soon as it is chosen.
 */
@Component({
  selector: 'app-offer-amg-contents',
  templateUrl: './offer-amg-contents.component.html',
  styleUrl: './offer-amg-contents.component.scss',
  imports: [
    ReactiveFormsModule,
    CardComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ButtonComponent,
    PromiseButtonDirective,
    HasPermissionDirective,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class OfferAmgContentsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly contents = inject(AmgContentsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  protected readonly offer = signal<Offer | null>(null);
  /** The offer's attributes as the page holds them */
  private attributes: Record<string, any> = {};
  /** Counts each content's uploads, so a slower earlier one cannot replace a later one */
  private readonly uploads: Partial<Record<AmgContentKey, number>> = {};

  /** One group of texts per form */
  protected readonly form = new FormGroup(Object.fromEntries(AMG_FORMS.map(amgForm => [amgForm.key,
    new FormGroup(Object.fromEntries(amgForm.fields.map(field => [field, new FormControl('', {nonNullable: true})])))],
  )) as Record<AmgFormKey, TextsGroup>);
  /** Each content's download: the stored file, or the one uploaded since */
  private readonly downloads = signal<Partial<Record<AmgContentKey, Record<string, any>>>>({});
  /** The name of each content's file chosen */
  private readonly chosen = signal<Partial<Record<AmgContentKey, string>>>({});
  private readonly uploadErrors = signal<ReadonlySet<AmgFormKey>>(new Set());
  private readonly saved = signal<ReadonlySet<AmgFormKey>>(new Set());
  protected readonly savePromise = signal<Promise<void> | null>(null);
  protected readonly downloadTypes = DOWNLOAD_TYPES;

  /** The forms with their groups, their download's name and the notices shown above them */
  protected readonly sections = computed(() => {
    const downloads = this.downloads();
    const chosen = this.chosen();
    const uploadErrors = this.uploadErrors();
    const saved = this.saved();
    return AMG_FORMS.map(amgForm => {
      const key = amgForm.key as AmgContentKey;
      const name = downloads[key]?.['fileName'] || chosen[key] || String(this.i18n.transform('select_file'));
      return {
        ...amgForm,
        group: this.form.controls[amgForm.key],
        download: amgForm.uploadError ? shortFileName(name) : null,
        uploadFailed: uploadErrors.has(amgForm.key),
        savedShown: saved.has(amgForm.key),
      };
    });
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach(timer => clearTimeout(timer)));
  }

  async ngOnInit(): Promise<void> {
    const id = offerIdOf(this.route);
    if (!id) return;
    const offer = offerOrNull(await this.offers.get(id, {}));
    if (!offer) return;
    this.attributes = {...(offer.attributes ?? {})};
    for (const amgForm of AMG_FORMS) {
      const stored = this.attributes[amgForm.attribute];
      this.form.controls[amgForm.key].reset(Object.fromEntries(amgForm.fields.map(field =>
        [field, textOf(stored, field, this.language)])));
    }
    this.downloads.set(Object.fromEntries(AMG_FORMS
      .filter(amgForm => amgForm.uploadError)
      .map(amgForm => [amgForm.key, this.attributes[amgForm.attribute]?.download ?? {}])));
    this.offer.set(offer);
    this.juicebox.navigationEvent(amgCrumb(offer, this.language, String(this.i18n.transform('offer'))));
  }

  /** Stores the offer's attributes as the page holds them, with the changes of every form */
  saveAmgContent(type: AmgFormKey): void {
    this.savePromise.set(this.store(type));
  }

  /** Uploads the file chosen as the content's download at once; once stored, it is kept with the next "Save" */
  async onFileAdd(file: File | null | undefined, type: AmgContentKey): Promise<void> {
    const offer = this.offer();
    if (!file || !offer) return;
    const upload = (this.uploads[type] ?? 0) + 1;
    this.uploads[type] = upload;
    this.chosen.update(chosen => ({...chosen, [type]: file.name}));
    const result = await this.contents.store('offers', offer._id, downloadDetails(file.name), file);
    if (upload !== this.uploads[type]) return;
    if (!result?.success) {
      this.flash(this.uploadErrors, type);
      return;
    }
    this.downloads.update(downloads => ({...downloads, [type]: result.payload}));
  }

  protected onFileChosen(event: Event, type: AmgFormKey): void {
    void this.onFileAdd((event.target as HTMLInputElement).files?.[0], type as AmgContentKey);
  }

  private async store(type: AmgFormKey): Promise<void> {
    const offer = this.offer();
    if (!offer) return;
    this.attributes = this.attributesToSave();
    const result = await this.offers.updateOffer(offer._id, {attributes: this.attributes});
    if (result?.success) this.flash(this.saved, type);
  }

  /** The offer's attributes with every form's texts in the admin's language and the downloads */
  private attributesToSave(): Record<string, any> {
    const attributes = {...this.attributes};
    const downloads = this.downloads();
    for (const amgForm of AMG_FORMS) {
      const group = this.form.controls[amgForm.key];
      const changed = Object.fromEntries(amgForm.fields.map(field => [field, group.controls[field].dirty]));
      const content = contentToSave(attributes[amgForm.attribute], amgForm, group.getRawValue(), changed, this.language);
      const download = downloads[amgForm.key as AmgContentKey];
      if (amgForm.uploadError && download && Object.keys(download).length) content['download'] = download;
      attributes[amgForm.attribute] = content;
    }
    return attributes;
  }

  /** Shows a form's notice for three seconds */
  private flash(notices: WritableSignal<ReadonlySet<AmgFormKey>>, key: AmgFormKey): void {
    notices.update(shown => new Set(shown).add(key));
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      notices.update(shown => {
        const next = new Set(shown);
        next.delete(key);
        return next;
      });
    }, NOTICE_TIME);
    this.timers.add(timer);
  }
}
