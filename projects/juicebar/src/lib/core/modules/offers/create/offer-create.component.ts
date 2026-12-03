import {Component, computed, ElementRef, inject, OnInit, signal, viewChild} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {Router} from '@angular/router';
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
  TimeStruct,
} from '../../../../ui-components';
import {ListingStateService} from '../../../shared/components/listing-pane/listing-pane';
import {PromiseButtonDirective} from '../../../shared/directives/PromiseButton';
import {HelperService} from '../../../shared/services/helper.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../categories/categories.service';
import {Category} from '../../categories/categories.types';
import {GeocodingService} from '../../locations/geocoding.service';
import {LocationsService} from '../../locations/locations.service';
import {LocationFetchOptions} from '../../locations/locations.types';
import {OffersTranslationPipe} from '../i18n/offers.translation';
import {OFFERS_LISTING_STATE} from '../listing/offers-listing.state';
import {firstLanguageText, OFFERS_URL} from '../offers-shared';
import {OffersService} from '../offers.service';
import {OfferType} from '../offers.types';
import {offerCreateData, OfferCreateSwitches} from './offer-create-data';

/** The categories the page reads, with the children they list */
const CATEGORIES_PAGE_SIZE = 100;

/** A choice of the Categories and Select region fields */
interface Choice {
  id: string;
  name: string;
}

/**
 * The page that creates an offer: its name and short description in the admin's language, type, categories, address,
 * regions, dates and times, the switches and a password. "Create" (or Enter in a text field) looks up the address's
 * coordinates, sends the offer and, once it is created, opens the listing. Leaving with changes not sent asks first.
 */
@Component({
  selector: 'app-offer-create',
  templateUrl: './offer-create.component.html',
  styleUrl: './offer-create.component.scss',
  imports: [
    ReactiveFormsModule,
    CardComponent,
    FormFieldComponent,
    LabelComponent,
    ErrorComponent,
    InputDirective,
    SelectComponent,
    OptionComponent,
    SlideToggleComponent,
    TimepickerComponent,
    DatepickerComponent,
    ButtonComponent,
    PromiseButtonDirective,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class OfferCreateComponent implements OnInit {
  private readonly service = inject(OffersService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly locationsService = inject(LocationsService);
  private readonly geocoding = inject(GeocodingService);
  private readonly helper = inject(HelperService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly listingStates = inject(ListingStateService);
  private readonly router = inject(Router);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  private readonly createButton = viewChild.required('createButton', {read: ElementRef<HTMLButtonElement>});

  /** The backend's address, for the preview link's example */
  protected readonly endpoint = this.juicebox.getEndPoint();
  /** The admin's countries, in German for `de_DE`, else in English */
  protected readonly countries = this.juicebox.getCountriesByLanguage(this.language);
  private readonly types: OfferType[] = this.service.getOfferTypes();
  private readonly typeChoices = this.types.map(type => ({type: type.type, label: String(this.i18n.transform(type.type))}));
  protected readonly typeSearch = signal('');
  /** The types whose stored name holds what is typed */
  protected readonly typeOptions = computed(() => {
    const typed = this.typeSearch().toLowerCase();
    return typed ? this.typeChoices.filter(choice => choice.type.toLowerCase().includes(typed)) : this.typeChoices;
  });
  protected readonly categories = signal<Choice[]>([]);
  protected readonly regions = signal<Choice[]>([]);

  /** The fields a change to which counts as unsaved; the switches are not among them */
  protected readonly form = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: Validators.required}),
    shortDescription: new FormControl('', {nonNullable: true, validators: Validators.maxLength(100)}),
    type: new FormControl<string | null>(null),
    categories: new FormControl<string[] | null>(null),
    street: new FormControl<string | null>(null),
    postcode: new FormControl<string | null>(null),
    city: new FormControl('', {nonNullable: true}),
    country: new FormControl<string | null>(null),
    location: new FormControl<string[] | null>(null),
    startDate: new FormControl<DateStruct | string | null>(null),
    fromTime: new FormControl<TimeStruct | null>(null),
    endDate: new FormControl<DateStruct | string | null>(null),
    toTime: new FormControl<TimeStruct | null>(null),
    password: new FormControl('', {nonNullable: true}),
  });

  /** The switches, off at first; one never touched is not sent */
  protected readonly archived = signal<boolean | undefined>(undefined);
  protected readonly isPublic = signal<boolean | undefined>(undefined);
  protected readonly preview = signal<boolean | undefined>(undefined);
  protected readonly sending = signal(false);

  async ngOnInit(): Promise<void> {
    this.juicebox.navigationEvent({
      location: this.i18n.transform('offer'),
      subject: this.i18n.transform('create_offer'),
      link: OFFERS_URL,
    });
    void this.fetchRegions();
    await this.fetchCategories();
  }

  protected setArchived(value: boolean): void {
    this.archived.set(value);
  }

  /** Public on while Preview is on switches Preview off */
  protected setPublic(value: boolean): void {
    this.isPublic.set(value);
    if (this.preview() && value) this.preview.set(false);
  }

  /** Preview on while Public is on switches Public off */
  protected setPreview(value: boolean): void {
    this.preview.set(value);
    if (this.isPublic() && value) this.isPublic.set(false);
  }

  /** Enter in a text field creates, as "Create" does */
  protected onEnter(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    this.createButton().nativeElement.click();
  }

  /**
   * Marks every field touched and sends nothing while the name is missing or the short description too long. With a
   * street, a city and a country the coordinates are looked up first. Once the offer is created the listing opens; a
   * refusal or no answer leaves the page as it is, unsaved.
   */
  protected async create(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.blocked() || this.sending()) return;
    this.sending.set(true);
    try {
      const fields = this.form.getRawValue();
      let coordinates: unknown = '';
      if (fields.street && fields.city && fields.country) {
        coordinates = await this.geocoding.coordinatesOf(fields.street, fields.city, fields.country);
      }
      const switches: OfferCreateSwitches = {archived: this.archived(), public: this.isPublic(), preview: this.preview()};
      const dates = {
        startDate: this.dateOf(fields.startDate, fields.fromTime),
        endDate: this.dateOf(fields.endDate, fields.toTime),
      };
      const data = offerCreateData(fields, switches, dates, coordinates, this.language, text => this.juicebox.slugify(text));
      const created = await this.service.createOffer({...data}).catch(() => null);
      if (!created) return;
      this.form.markAsPristine();
      this.listingStates.forget(OFFERS_LISTING_STATE);
      await this.router.navigateByUrl(OFFERS_URL);
    } finally {
      this.sending.set(false);
    }
  }

  /** The day with its time in the browser's time zone, at midnight without a time; no day, no date */
  /** Whether a field stops the offer from being created; a date that can't be read counts as no date and stops nothing */
  private blocked(): boolean {
    return Object.entries(this.form.controls)
      .some(([name, control]) => control.invalid && name !== 'startDate' && name !== 'endDate');
  }

  /** A date as sent with its time; text that is no date counts as no date */
  private dateOf(date: DateStruct | string | null, time: TimeStruct | null): Date | null {
    if (!date || typeof date !== 'object') return null;
    return this.helper.toDBDate({...date, ...(time ?? {})});
  }

  /** The first 100 categories followed by the children they list, each by its name in its first language */
  private async fetchCategories(): Promise<void> {
    const options: Parameters<CategoriesService['fetch']>[3] & {filters: Record<string, unknown>} = {filters: {}};
    const result = await this.categoriesService.fetch([], 0, CATEGORIES_PAGE_SIZE, options).catch(() => null);
    if (!result?.success) return;
    // As the old page: the children of each category read are listed after them, and theirs in turn; each category once
    const queue: Category[] = [...(result.payload?.items ?? [])];
    const ids = new Set<string>();
    const listed: Category[] = [];
    for (let index = 0; index < queue.length; index++) {
      const category = queue[index];
      if (!ids.has(category._id)) {
        ids.add(category._id);
        listed.push(category);
      }
      queue.push(...(category.children ?? []));
    }
    this.categories.set(listed.map(category => ({id: category._id, name: firstLanguageText(category.name)})));
  }

  /** The regions that are not archived, newest first, each by its name in the admin's language or with its language's code */
  private async fetchRegions(): Promise<void> {
    const options: LocationFetchOptions & {filters: {type: string}} = {filters: {type: 'region'}};
    const result = await this.locationsService.fetch(0, 0, options).catch(() => null);
    const locations = result?.payload?.locations;
    if (!locations) return;
    this.regions.set(locations.map(location => ({
      id: location._id,
      name: this.juicebox.getAutoLanguage(location.name, this.language) ?? '',
    })));
  }
}

