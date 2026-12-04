import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {AbstractControl, FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  DatepickerComponent,
  DateStruct,
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  SlideToggleComponent,
  TimepickerComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {HelperService, TimeFormat} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../../categories/categories.service';
import {GeocodingService} from '../../../locations/geocoding.service';
import {LocationsService} from '../../../locations/locations.service';
import {LocationFetchOptions} from '../../../locations/locations.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {firstLanguageText, hasAmgShop, offerIdOf, textInLanguage} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {offerCrumb, readOffer} from './offer-crumb';
import {VenuesService} from './venues.service';

/** An entry to choose: the id kept and the name shown */
interface Choice {
  id: string;
  name: string;
}

/** A venue to choose, with its names, which typing searches */
interface VenueChoice extends Choice {
  names: Record<string, string>;
}

/** The offer's address as the tab edits it */
interface OfferLocation {
  street?: string;
  postcode?: string;
  city?: Record<string, string> | string;
  country?: string;
  [key: string]: unknown;
}

/** The preview link's slugs are read in German, to match its "/de-de/" path */
const PREVIEW_LANGUAGE = 'de_DE';
/** After the backend's address where the backend built no preview link */
const PREVIEW_EXAMPLE = '/de-de/countrySlug/regionSlug/billboardSlug/offerSlug';
/** "Categories" offers the first-level categories among the first this many */
const CATEGORIES_PAGE_SIZE = 100;

/** A text kept per language with one language's text replaced, the others as they are */
function withText(texts: unknown, language: string, text: string): Record<string, string> {
  return {...(texts && typeof texts === 'object' ? texts as Record<string, string> : {}), [language]: text};
}

/** A control's value as sent: none for one the offer had no value for and that was not changed, null for one cleared */
function sent<T>(control: AbstractControl<T | null>): T | null | undefined {
  return control.value ?? (control.dirty ? null : undefined);
}

/** The regions kept in `attributes.location`: a single one as a list */
function regionsOf(value: unknown): string[] | null {
  if (typeof value === 'string') return value ? [value] : null;
  return Array.isArray(value) ? value : null;
}

/**
 * The Details tab: the offer's name, short description, type, categories, address, regions, venues, dates, switches
 * and password in the admin's language, its preview link and, with `amgshop`, its additional categories. Saving
 * stores the changes, with the address's coordinates, and loads the whole page again; a refusal is shown and the tab
 * stays as it is.
 */
@Component({
  selector: 'app-offer-details-tab',
  templateUrl: './offer-details-tab.component.html',
  styleUrl: './offer-details-tab.component.scss',
  imports: [
    CardComponent,
    ReactiveFormsModule,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ErrorComponent,
    SelectComponent,
    OptionComponent,
    DatepickerComponent,
    TimepickerComponent,
    SlideToggleComponent,
    ButtonComponent,
    PromiseButtonDirective,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class OfferDetailsTabComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly categories = inject(CategoriesService);
  private readonly locations = inject(LocationsService);
  private readonly venues = inject(VenuesService);
  private readonly configuration = inject(ConfigurationService);
  private readonly geocoding = inject(GeocodingService);
  private readonly helper = inject(HelperService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  private readonly offerId = offerIdOf(this.route);

  /**
   * The fields; leaving the tab after one was changed by hand asks first (unsavedChangesGuard). The switches are not
   * among them: changing only those does not count.
   */
  readonly form = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: Validators.required}),
    shortDescription: new FormControl('', {nonNullable: true, validators: Validators.maxLength(300)}),
    type: new FormControl<string | null>(null),
    categories: new FormControl<string[] | null>(null),
    additional_categories: new FormControl<string[] | null>(null),
    street: new FormControl<string | null>(null),
    postcode: new FormControl<string | null>(null),
    city: new FormControl<string | null>(null),
    country: new FormControl<string | null>(null),
    location: new FormControl<string[] | null>(null),
    venues: new FormControl<string[] | null>(null),
    startDate: new FormControl<DateStruct | null>(null),
    fromTime: new FormControl<TimeFormat | null>(null),
    endDate: new FormControl<DateStruct | null>(null),
    toTime: new FormControl<TimeFormat | null>(null),
    password: new FormControl<string | null>(null),
  });

  /** The offer was read, or could not be: the form shows */
  protected readonly ready = signal(false);
  protected readonly amg = signal(false);
  /** The address fields show only for an offer with a location */
  protected readonly hasLocation = signal(false);
  /** The switches, as stored until switched */
  protected readonly archived = signal<boolean | undefined>(undefined);
  protected readonly isPublic = signal<boolean | undefined>(undefined);
  protected readonly preview = signal<boolean | undefined>(undefined);
  protected readonly types = this.offers.getOfferTypes().map(type => ({type: type.type, label: String(this.i18n.transform(type.type))}));
  protected readonly countries = this.juicebox.getCountriesByLanguage(this.language);
  protected readonly categoryOptions = signal<Choice[]>([]);
  protected readonly regionOptions = signal<Choice[]>([]);
  private readonly allVenues = signal<VenueChoice[]>([]);
  /** What is typed in "Select venue" */
  protected readonly venueSearch = signal('');
  private readonly chosenVenues = toSignal(this.form.controls.venues.valueChanges, {initialValue: null});
  /** The venues whose English or German name holds the text typed, in any case; the chosen ones stay */
  protected readonly venueOptions = computed(() => {
    const term = this.venueSearch().toLowerCase();
    if (!term) return this.allVenues();
    const chosen = this.chosenVenues() ?? [];
    return this.allVenues().filter(venue => chosen.includes(venue.id)
      || !!venue.names['en_GB']?.toLowerCase().includes(term)
      || !!venue.names['de_DE']?.toLowerCase().includes(term));
  });
  /** The calendar of "End date" offers no day before the start date */
  protected readonly startDate = toSignal(this.form.controls.startDate.valueChanges, {initialValue: null});
  protected readonly endpoint = this.juicebox.getEndPoint();
  protected readonly previewExample = this.endpoint + PREVIEW_EXAMPLE;
  /** The offer's preview link after the backend's address and "/de-de/"; null where the backend built none */
  protected readonly previewLink = signal<string | null>(null);
  /** "Save" is on with `offers:role#update` or `offers:role#updated` */
  protected readonly canSave = !!this.juicebox.hasPermission('offers:role#update|updated');
  protected readonly savePromise = signal<Promise<void> | null>(null);

  private offer: Offer | null = null;
  /** The offer's location as stored (the first of a list); null for an offer without one */
  private location: OfferLocation | null = null;

  async ngOnInit(): Promise<void> {
    const answer = this.offerId
      ? await this.offers.get(this.offerId, {generatePreviewLink: true, language: PREVIEW_LANGUAGE}).catch(() => null)
      : null;
    this.offer = readOffer(answer);
    this.fill(this.offer);
    this.ready.set(true);

    await this.fetchCategories();
    void this.fetchRegions();
    void this.fetchVenues();
    this.amg.set(await hasAmgShop(this.configuration).catch(() => false));

    this.juicebox.navigationEvent(offerCrumb(this.offer, this.language, this.i18n.transform('offer')));
  }

  /** Switching "Public" on while "Preview" is on switches "Preview" off */
  protected switchPublic(value: boolean): void {
    this.isPublic.set(value);
    if (value && this.preview()) this.preview.set(false);
  }

  /** Switching "Preview" on while "Public" is on switches "Public" off */
  protected switchPreview(value: boolean): void {
    this.preview.set(value);
    if (value && this.isPublic()) this.isPublic.set(false);
  }

  /** Every field as touched; with a name and a short description of at most 300 characters, the changes are sent */
  update(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.savePromise.set(this.store());
  }

  /** Loads the whole page again */
  protected reload(): void {
    window.location.reload();
  }

  /**
   * The offer's changes: the texts with every language, the admin's language's as typed; the slug made from the name;
   * the attributes as read with the regions, venues and password (and the address's coordinates), without the preview
   * link; the address where the offer has one; with `amgshop` the additional categories. Saved, the page loads again;
   * refused, the backend's error shows and the changes stay, still not saved.
   */
  private async store(): Promise<void> {
    if (!this.offerId) return;
    const offer = this.offer;
    const language = this.language;
    const controls = this.form.controls;

    const name = withText(offer?.name, language, controls.name.value);
    const slug: Record<string, string> = offer?.slug && typeof offer.slug === 'object' ? {...offer.slug} : {[language]: ''};
    if (name[language]) slug[language] = this.juicebox.slugify(name[language]);

    const attributes: Record<string, unknown> = {...(offer?.attributes ?? {})};
    const regions = sent(controls.location);
    if (regions !== undefined) attributes['location'] = regions;
    const venues = sent(controls.venues);
    if (venues !== undefined) attributes['venues'] = venues;
    const password = sent(controls.password);
    if (password !== undefined) attributes['password'] = password;
    delete attributes['previewLink'];

    const data: Record<string, unknown> = {
      name,
      slug,
      shortDescription: withText(offer?.shortDescription, language, controls.shortDescription.value),
      startDate: this.toDate(controls.startDate.value, controls.fromTime.value),
      endDate: this.toDate(controls.endDate.value, controls.toTime.value),
      isPrivate: offer?.isPrivate,
      public: this.isPublic(),
      archived: this.archived(),
      preview: this.preview(),
      type: sent(controls.type),
      categories: sent(controls.categories),
      attributes,
    };

    const location = this.location;
    if (location) {
      const street = sent(controls.street);
      const city = controls.city.value;
      const country = sent(controls.country);
      if (street && city && country) {
        // The first match, none where nothing is found; a failed look-up keeps the coordinates as read
        try {
          attributes['coordinates'] = await this.geocoding.findCoordinates(street, city, country);
        } catch {
          // kept as read
        }
      }
      data['location'] = {
        street,
        postcode: sent(controls.postcode),
        // Kept per language, only the admin's language's text replaced; one text as it is
        city: !controls.city.dirty ? location.city
          : location.city && typeof location.city === 'object' ? {...location.city, [language]: city} : city,
        country,
      };
    }
    if (this.amg()) data['additional_categories'] = sent(controls.additional_categories);

    const result = await this.offers.updateOffer(this.offerId, data).catch(() => null);
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.i18n.transform(result?.error));
      return;
    }
    this.form.markAsPristine();
    this.reload();
  }

  /** A day with its time in local time; a day without a time at 00:00; no day, no date */
  private toDate(date: DateStruct | null, time: TimeFormat | null): Date | null {
    return date ? this.helper.toDBDate({...date, ...(time ?? {})}) : null;
  }

  /** The form from the offer: empty where it could not be read, empty fields for what it lacks */
  private fill(offer: Offer | null): void {
    const language = this.language;
    const attributes = offer?.attributes ?? {};
    const stored: unknown = Array.isArray(offer?.location) ? offer.location[0] : offer?.location;
    this.location = stored && typeof stored === 'object' ? stored as OfferLocation : null;
    const city = this.location?.city;
    this.form.reset({
      name: textInLanguage(offer?.name, language),
      shortDescription: textInLanguage(offer?.shortDescription, language),
      type: offer?.type ?? null,
      categories: offer?.categories ?? null,
      additional_categories: offer?.additional_categories ?? null,
      street: this.location?.street ?? null,
      postcode: this.location?.postcode ?? null,
      city: typeof city === 'string' ? city : city ? city[language] ?? null : null,
      country: this.location?.country ?? null,
      location: regionsOf(attributes['location']),
      venues: Array.isArray(attributes['venues']) ? attributes['venues'] : null,
      startDate: this.helper.dateForDatepicker(offer?.startDate as Date),
      fromTime: this.helper.timeForTimepicker(offer?.startDate),
      endDate: this.helper.dateForDatepicker(offer?.endDate as Date),
      toTime: this.helper.timeForTimepicker(offer?.endDate),
      password: attributes['password'] ?? null,
    });
    this.hasLocation.set(!!this.location);
    this.archived.set(offer?.archived);
    this.isPublic.set(offer?.public);
    this.preview.set(offer?.preview);
    const previewLink = attributes['previewLink'];
    this.previewLink.set(previewLink ? this.endpoint + '/de-de/' + previewLink : null);
  }

  /** The first-level categories among the first 100, in the order they were created, by their name in its first language */
  private async fetchCategories(): Promise<void> {
    const options = {filters: {}} as Parameters<CategoriesService['fetch']>[3];
    const result = await this.categories.fetch([], 0, CATEGORIES_PAGE_SIZE, options).catch(() => null);
    if (!result?.success) return;
    this.categoryOptions.set((result.payload?.items ?? [])
      .filter(category => !category.parent_id)
      .map(category => ({id: category._id, name: firstLanguageText(category.name)})));
  }

  /** All locations of type `region`, each by its name in the admin's language, else "[XX]" and its first name */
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

  /** All venues, each by its name in the admin's language, else "[XX]" and its first name */
  private async fetchVenues(): Promise<void> {
    const result = await this.venues.fetch(0, 0, {}).catch(() => null);
    this.allVenues.set((result?.payload?.items ?? []).map(venue => ({
      id: venue._id,
      name: this.juicebox.getAutoLanguage(venue.name, this.language) ?? '',
      names: venue.name ?? {},
    })));
  }
}
