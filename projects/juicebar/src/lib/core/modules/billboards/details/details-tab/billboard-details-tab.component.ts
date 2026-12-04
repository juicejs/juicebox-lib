import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  SlideToggleComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../../categories/categories.service';
import {listedName} from '../../../offers/listing/offer-rows';
import {GeocodingService} from '../../../locations/geocoding.service';
import {LocationsService} from '../../../locations/locations.service';
import {LocationFetchOptions} from '../../../locations/locations.types';
import {billboardIdOf} from '../../billboards-shared';
import {BillboardsService} from '../../billboards.service';
import {Billboard, BillboardContact} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {billboardCrumb, readBillboard} from './billboard-crumb';

/** An entry to choose: the id kept and the name shown */
export interface Choice {
  id: string;
  name: string;
  /** How the option is listed where it differs from `name`, such as "[EN] Sport" */
  label?: string;
}

/** The preview link is asked for, and shown under "/de-de/", in German */
const PREVIEW_LANGUAGE = 'de_DE';
const PREVIEW_PATH = '/de-de/';
/** After the backend's address where the backend built no preview link */
const PREVIEW_EXAMPLE = '/de-de/countrySlug/regionSlug/billboardSlug';
/** "Categories" offers the categories among the first this many */
const CATEGORIES_PAGE_SIZE = 100;
/** An e-mail as the old field's pattern had it */
const EMAIL_PATTERN = '^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+.[a-zA-Z0-9-.]+$';

/** The regions kept in the contact's `location`: a single one as a list, none as an empty list */
function regionsOf(location: BillboardContact['location']): string[] {
  if (Array.isArray(location)) return location;
  return location ? [location] : [];
}

/** A text field of the contact: empty text where the billboard lacks it or keeps it empty */
function textField(): FormControl<string | null> {
  return new FormControl<string | null>('');
}

/**
 * The Details tab: the billboard's title in the admin's language, its categories, its switches (front page, show
 * title, public, preview), its password and its contact with address and regions, and its preview link. Saving
 * checks the form, looks up the address's coordinates and sends the changes; once the backend accepts them the
 * billboard is read again, without a notice. A refusal shows the error and keeps the changes, still not saved.
 */
@Component({
  selector: 'app-billboard-details-tab',
  templateUrl: './billboard-details-tab.component.html',
  styleUrl: './billboard-details-tab.component.scss',
  imports: [
    ReactiveFormsModule,
    CardComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ErrorComponent,
    SelectComponent,
    OptionComponent,
    SlideToggleComponent,
    ButtonComponent,
    PromiseButtonDirective,
    BillboardsTranslationPipe,
  ],
  providers: [BillboardsTranslationPipe],
})
export class BillboardDetailsTabComponent implements OnInit {
  /** The tab was closed: a late answer sets no breadcrumb on the page opened since */
  private destroyed = false;
  private readonly route = inject(ActivatedRoute);
  private readonly billboards = inject(BillboardsService);
  private readonly categories = inject(CategoriesService);
  private readonly locations = inject(LocationsService);
  private readonly geocoding = inject(GeocodingService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  /** The billboard of the address; another billboard's address creates the tab anew */
  private readonly billboardId = billboardIdOf(this.route);

  /**
   * The fields; leaving the tab after one was changed by hand, the switches included, asks first
   * (unsavedChangesGuard). The switches the billboard has no value for stay without one until switched.
   */
  readonly form = new FormGroup({
    title: new FormControl('', {nonNullable: true, validators: Validators.required}),
    categories: new FormControl<string[] | null>([]),
    selected: new FormControl<boolean | null>(false),
    show_title: new FormControl<boolean | null>(null),
    public: new FormControl<boolean | null>(null),
    preview: new FormControl<boolean | null>(null),
    password: new FormControl<string | null>(null),
    name: textField(),
    vatid: textField(),
    phone: textField(),
    email: new FormControl<string | null>('', Validators.pattern(EMAIL_PATTERN)),
    firstname: textField(),
    lastname: textField(),
    street: textField(),
    postcode: textField(),
    city: textField(),
    country: new FormControl<string | null>(''),
    location: new FormControl<string[] | null>([], Validators.required),
    fax: textField(),
  });

  /** The billboard was read, or could not be: the form shows */
  protected readonly ready = signal(false);
  /** The admin's countries, in German for `de_DE`, else in English */
  protected readonly countries = this.juicebox.getCountriesByLanguage(this.language);
  protected readonly categoryOptions = signal<Choice[]>([]);
  protected readonly regionOptions = signal<Choice[]>([]);
  protected readonly endpoint = this.juicebox.getEndPoint();
  protected readonly previewExample = this.endpoint + PREVIEW_EXAMPLE;
  /** The billboard's preview link after the backend's address and "/de-de/"; null where the backend built none */
  protected readonly previewLink = signal<string | null>(null);
  protected readonly saving = signal(false);

  /** The billboard as read; null where it could not be */
  private billboard: Billboard | null = null;
  /** Counts the readings of the billboard, so a slower older one can't replace a newer one */
  private request = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    void this.fetchRegions();
    void this.fetchCategories();
    await this.load();
    this.ready.set(true);
  }

  /** Switching "Public" on while "Preview" is on switches "Preview" off */
  protected switchPublic(value: boolean): void {
    if (value && this.form.controls.preview.value) this.form.controls.preview.setValue(false);
  }

  /** Switching "Preview" on while "Public" is on switches "Public" off */
  protected switchPreview(value: boolean): void {
    if (value && this.form.controls.public.value) this.form.controls.public.setValue(false);
  }

  /**
   * Marks every field touched; while the title is empty, the e-mail is not like an address or no region is chosen,
   * nothing is sent and the fields show their marks. Otherwise the changes are sent.
   */
  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    void this.store().finally(() => this.saving.set(false));
  }

  /**
   * The slug made from the title; the coordinates looked up where street, city and country are given; then the
   * title and slug with every language, the switches, the categories, the coordinates, the contact and the
   * password. Accepted, the tab counts as unchanged and the billboard is read again; refused or unanswered, the
   * error shows and the changes stay, still not saved.
   */
  private async store(): Promise<void> {
    const billboard = this.billboard;
    // Nothing to send to where no billboard could be read
    if (!billboard) return;
    const value = this.form.getRawValue();
    const language = this.language;

    const title = {...(billboard.title ?? {}), [language]: value.title};
    const slug = {...(billboard.slug ?? {}), [language]: this.juicebox.slugify(value.title)};
    // As read where the address lacks a part or the look-up fails; none where nothing is found
    let coordinates = billboard.attributes?.coordinates;
    if (value.street && value.city && value.country) {
      try {
        coordinates = await this.geocoding.findCoordinates(value.street, value.city, value.country);
      } catch {
        // The look-up failed: the coordinates stay as read
      }
    }

    const result = await this.billboards.updateBillboard(billboard._id, {
      title,
      slug,
      selected: value.selected ?? undefined,
      show_title: value.show_title ?? undefined,
      public: value.public ?? undefined,
      preview: value.preview ?? undefined,
      categories: value.categories,
      'attributes.coordinates': coordinates,
      'attributes.contact': {
        name: value.name,
        vatid: value.vatid,
        phone: value.phone,
        email: value.email,
        firstname: value.firstname,
        lastname: value.lastname,
        street: value.street,
        postcode: value.postcode,
        city: value.city,
        country: value.country,
        location: value.location,
        fax: value.fax,
      },
      'attributes.password': value.password ?? undefined,
    }).catch(() => null);
    if (!result?.success) {
      this.juicebox.showToast('error', String(this.i18n.transform('error')), result?.error ? String(result.error) : undefined);
      return;
    }
    this.form.markAsPristine();
    await this.load();
  }

  /** The billboard, with its preview link in German; once read, the form and the breadcrumb */
  private async load(): Promise<void> {
    if (!this.billboardId) return;
    const request = ++this.request;
    const result = await this.billboards.get(this.billboardId, {generatePreviewUrl: true, language: PREVIEW_LANGUAGE})
      .catch(() => null);
    if (request !== this.request || this.destroyed) return;
    const billboard = readBillboard(result);
    // Where it cannot be read, the form stays empty and no breadcrumb is set
    if (!billboard) return;
    this.billboard = billboard;
    this.fill(billboard);
    this.juicebox.navigationEvent(billboardCrumb(billboard, this.language, String(this.i18n.transform('billboards'))));
  }

  /** The form from the billboard: empty text for what it lacks, "Put on frontpage" off where it has no value */
  private fill(billboard: Billboard): void {
    const attributes = billboard.attributes ?? {};
    const contact: BillboardContact = attributes.contact ?? {};
    this.form.reset({
      title: billboard.title?.[this.language] ?? '',
      categories: billboard.categories ?? [],
      selected: billboard.selected || false,
      show_title: billboard.show_title ?? null,
      public: billboard.public ?? null,
      preview: billboard.preview ?? null,
      password: attributes.password ?? null,
      name: contact.name || '',
      vatid: contact.vatid || '',
      phone: contact.phone || '',
      email: contact.email || '',
      firstname: contact.firstname || '',
      lastname: contact.lastname || '',
      street: contact.street || '',
      postcode: contact.postcode || '',
      city: contact.city || '',
      country: contact.country || '',
      location: regionsOf(contact.location),
      fax: contact.fax || '',
    });
    const previewLink = attributes.previewLink;
    this.previewLink.set(previewLink ? this.endpoint + PREVIEW_PATH + previewLink : null);
  }

  /**
   * The categories among the first 100 with the filter `parents`, in the order answered: listed as the old list showed
   * them, the language's code in brackets and the name ("[EN] Sport"), and chosen by the name alone
   */
  private async fetchCategories(): Promise<void> {
    const result = await this.categories.fetch([], 0, CATEGORIES_PAGE_SIZE, {filters: {parents: true}}).catch(() => null);
    if (!result?.success) return;
    const missing = String(this.i18n.transform('missing_name_translation'));
    this.categoryOptions.set((result.payload?.items ?? []).map(category => {
      const listed = listedName(category.name, this.language);
      return {
        id: category._id,
        name: listed?.text ?? missing,
        label: listed ? (listed.code ? `[${listed.code}] ${listed.text}` : listed.text) : missing,
      };
    }));
  }

  /** The locations of type `region`, each by its name in the admin's language, else "[XX]" and its first name */
  private async fetchRegions(): Promise<void> {
    const options = {filters: {type: 'region'}} as LocationFetchOptions;
    const result = await this.locations.fetch(0, 0, options).catch(() => null);
    const locations = result?.payload?.locations;
    if (!locations) return;
    this.regionOptions.set(locations.map(location => ({
      id: location._id,
      name: this.juicebox.getAutoLanguage(location.name, this.language) ?? '',
    })));
  }
}
