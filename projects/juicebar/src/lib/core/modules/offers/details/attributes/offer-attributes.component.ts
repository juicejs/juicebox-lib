import {Component, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {AngularEditorConfig} from '@kolkov/angular-editor';
import {
  ButtonComponent,
  CardComponent,
  DatepickerComponent,
  DateStruct,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  RichTextEditorComponent,
  SelectComponent,
  SlideToggleComponent,
  TimepickerComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {HelperService} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf, textIn} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {OFFER_EDITOR_CONFIG, OfferEditorImageService} from '../content/offer-editor-image.service';
import {offerCrumb, readOffer} from '../details-tab/offer-crumb';
import {OfferAttributeField} from './offer-attributes.types';

/** How a field other than a switch or an editor is edited; `none` shows its label alone */
type FieldKind = 'input' | 'date' | 'time' | 'dropdown' | 'none';

interface ShownField {
  field: OfferAttributeField;
  /** The field's name as it stands (in the admin's language, else its first), followed by ":" */
  label: string;
  kind: FieldKind;
}

type AttributesForm = FormGroup<Record<string, FormControl<unknown>>>;

function kindOf(datatype: string | undefined): FieldKind {
  switch (datatype) {
    case 'text':
    case 'number':
      return 'input';
    case 'date':
    case 'time':
    case 'dropdown':
      return datatype;
    default:
      return 'none';
  }
}

/**
 * The Attributes tab: the attribute fields the project configures for offers, in three groups (switches, the other
 * fields, rich text editors) holding the offer's values, and saving them. The tab stays as it is after saving.
 */
@Component({
  selector: 'app-offer-attributes',
  templateUrl: './offer-attributes.component.html',
  styleUrl: './offer-attributes.component.scss',
  imports: [
    CardComponent,
    ReactiveFormsModule,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    DatepickerComponent,
    TimepickerComponent,
    SelectComponent,
    OptionComponent,
    SlideToggleComponent,
    RichTextEditorComponent,
    ButtonComponent,
    PromiseButtonDirective,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class OfferAttributesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly configuration = inject(ConfigurationService);
  private readonly helper = inject(HelperService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly images = inject(OfferEditorImageService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  private readonly offerId = offerIdOf(this.route);

  /** The Content tab's editor setup, its images uploaded to the offer's editor image route */
  protected readonly editorConfig: AngularEditorConfig = {
    ...OFFER_EDITOR_CONFIG,
    upload: (file: File) => this.images.uploadImage(file, this.offerId ?? ''),
  };
  /** No day before 1 January 1960 */
  protected readonly minDate: DateStruct = {year: 1960, month: 1, day: 1};
  protected readonly switches = signal<ShownField[]>([]);
  protected readonly inputs = signal<ShownField[]>([]);
  protected readonly editors = signal<ShownField[]>([]);
  /** One control per configured field; leaving after one was changed asks first (unsavedChangesGuard) */
  protected readonly form = signal<AttributesForm | null>(null);
  protected readonly savePromise = signal<Promise<void> | null>(null);

  private fields: OfferAttributeField[] = [];
  /** The offer's attributes as read, with the texts kept per language as saved since */
  private attributes: Record<string, unknown> = {};

  async ngOnInit(): Promise<void> {
    if (!this.offerId) return;
    const offer = readOffer(await this.offers.get(this.offerId).catch(() => null));
    const configured = await this.configuration.getBySchema('juicecommerce:offer:attribute').catch(() => null);
    const fields: OfferAttributeField[] = configured?.success && Array.isArray(configured.payload) ? configured.payload : [];

    this.juicebox.navigationEvent(offerCrumb(offer, this.language, this.i18n.transform('offer')));

    this.fields = fields;
    this.attributes = offer?.attributes ?? {};
    const shown = fields.map(field => ({field, label: textIn(field.name, this.language) + ':', kind: kindOf(field.datatype)}));
    this.switches.set(shown.filter(item => item.field.datatype === 'checkbox'));
    this.inputs.set(shown.filter(item => item.field.datatype !== 'checkbox' && item.field.datatype !== 'html'));
    this.editors.set(shown.filter(item => item.field.datatype === 'html'));
    this.form.set(this.buildForm(fields));
  }

  /** Always on: the backend checks `offers:role#update` */
  submit(): void {
    this.savePromise.set(this.store());
  }

  /**
   * Every configured field: one with `internationalization` with all its languages, the admin's language's text
   * replaced; a date as that day at 00:00 local time (an emptied one as none); any other, a dropdown's own choice
   * included, as it stands. The form counts as saved whatever the backend answers.
   */
  private async store(): Promise<void> {
    const form = this.form();
    if (!form || !this.offerId) return;
    const values = form.getRawValue();
    const data: Record<string, unknown> = {...values};
    let attributes = this.attributes;
    for (const field of this.fields) {
      const value = values[field.property];
      if (field.internationalization) {
        const kept = attributes[field.property];
        const texts = {...(kept && typeof kept === 'object' ? kept : {}), [this.language]: value};
        attributes = {...attributes, [field.property]: texts};
        data[field.property] = texts;
      } else if (field.datatype === 'date') {
        data[field.property] = this.helper.toDBDate(value as DateStruct);
      }
    }
    const result = await this.offers.updateAttributes(this.offerId, data).catch(() => null);
    if (!result?.success) {
      // Only a save the backend accepted counts: after a refusal, leaving still asks (owner's ruling, 2026-12-03)
      this.juicebox.showToast('error', this.i18n.transform('error'), this.i18n.transform(result?.error));
      return;
    }
    this.attributes = attributes;
    form.markAsPristine();
    this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('attributes_updated'));
  }

  /**
   * The offer's value of each field, in the admin's language for one kept per language and as a day for a date; an
   * empty text where the offer has none. Each field, a dropdown too, has a control of its own.
   */
  private buildForm(fields: OfferAttributeField[]): AttributesForm {
    const form: AttributesForm = new FormGroup<Record<string, FormControl<unknown>>>({});
    for (const field of fields) {
      const has = Object.prototype.hasOwnProperty.call(this.attributes, field.property);
      const stored = has ? this.attributes[field.property] : undefined;
      let value: unknown = '';
      if (has && field.internationalization) {
        value = stored && typeof stored === 'object' ? (stored as Record<string, string>)[this.language] ?? '' : '';
      } else if (has && field.datatype === 'date') {
        value = stored ? this.helper.dateForDatepicker(stored as Date) : stored;
      } else if (has) {
        value = stored;
      }
      form.addControl(field.property, new FormControl<unknown>(value));
    }
    return form;
  }
}
