import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {ButtonComponent, CardComponent, FormFieldComponent, InputDirective, LabelComponent} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {offerIdOf} from '../../offers-shared';
import {OffersService} from '../../offers.service';
import {Offer, VehiclesContent} from '../../offers.types';
import {amgCrumb, offerOrNull} from '../amg-dashboard/amg-dashboard-shared';
import {AmgPickListsComponent, PickItem} from './pick-lists/amg-pick-lists.component';

/** The vehicles are read this many at a time, until all are read */
const READ_PAGE_SIZE = 100;

/** The records chosen, in the order of their ids (each once); an id no record has is left out */
export function chosenInOrder(items: PickItem[], ids: unknown): PickItem[] {
  const byId = new Map(items.map(item => [item.id, item]));
  const unique = [...new Set(Array.isArray(ids) ? ids.map(String) : [])];
  return unique.map(id => byId.get(id)).filter((item): item is PickItem => !!item);
}

/**
 * The vehicles an offer's website page shows ("Vehicles"): a title, a headline and a subline in the admin's language, and
 * the vehicles chosen from the shop's vehicle articles, in the order staff drag them to. Kept in the offer's attribute
 * `vehicles_content`.
 */
@Component({
  selector: 'app-offer-vehicles',
  templateUrl: './offer-vehicles.component.html',
  styleUrl: './offer-vehicles.component.scss',
  imports: [
    ReactiveFormsModule,
    CardComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ButtonComponent,
    PromiseButtonDirective,
    AmgPickListsComponent,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class OfferVehiclesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly offers = inject(OffersService);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  private readonly language = this.juicebox.getLanguage();

  protected readonly offer = signal<Offer | null>(null);
  protected readonly form = new FormGroup({
    title: new FormControl('', {nonNullable: true, validators: Validators.required}),
    headline: new FormControl('', {nonNullable: true, validators: Validators.required}),
    subline: new FormControl('', {nonNullable: true, validators: Validators.required}),
  });
  private readonly status = toSignal(this.form.statusChanges, {initialValue: this.form.status});
  /** The vehicles not chosen */
  protected readonly available = signal<PickItem[]>([]);
  /** The vehicles chosen, in their order */
  protected readonly chosen = signal<PickItem[]>([]);
  protected readonly savePromise = signal<Promise<void> | null>(null);
  private readonly canUpdate = !!this.juicebox.hasPermission('offers:role#updated');
  /** Off without `offers:role#updated` and while a text is missing */
  protected readonly saveDisabled = computed(() => !this.canUpdate || this.status() !== 'VALID');

  async ngOnInit(): Promise<void> {
    const id = offerIdOf(this.route);
    if (!id) return;
    const offer = offerOrNull(await this.offers.get(id, {}));
    const vehicles = await this.readVehicles();
    this.juicebox.navigationEvent(amgCrumb(offer, this.language, String(this.i18n.transform('offer'))));
    if (!offer) return;

    const content: VehiclesContent = offer.attributes?.['vehicles_content'] ?? {};
    this.form.reset({
      title: content.title?.[this.language] || '',
      headline: content.headline?.[this.language] || '',
      subline: content.subline?.[this.language] || '',
    });
    const items = vehicles.map(vehicle => ({
      id: String(vehicle._id),
      label: String(this.autoLanguage.transform(vehicle.name)),
      hint: vehicle.shortDescription ? String(this.autoLanguage.transform(vehicle.shortDescription)) : '',
    }));
    const chosen = chosenInOrder(items, content.selected_vehicles);
    this.chosen.set(chosen);
    this.available.set(items.filter(item => !chosen.includes(item)));
    this.offer.set(offer);
  }

  /** Stores the texts in the admin's language and the vehicles chosen, in their order, in `vehicles_content` */
  save(): void {
    this.savePromise.set(this.store());
  }

  private async store(): Promise<void> {
    const offer = this.offer();
    if (!offer) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const values = this.form.getRawValue();
    const stored: VehiclesContent = offer.attributes?.['vehicles_content'] ?? {};
    const content: VehiclesContent = {
      ...stored,
      title: {...stored.title, [this.language]: values.title || ''},
      headline: {...stored.headline, [this.language]: values.headline || ''},
      subline: {...stored.subline, [this.language]: values.subline || ''},
      selected_vehicles: this.chosen().map(item => item.id),
    };
    const attributes = {...(offer.attributes ?? {}), vehicles_content: content};
    // The page holds what it sent, as the old one did
    this.offer.set({...offer, attributes});
    const result = await this.offers.updateOffer(offer._id, {attributes});
    if (!result?.success) {
      this.juicebox.showToast('error', String(this.i18n.transform('amg_vehicles_not_saved')));
      return;
    }
    this.juicebox.showToast('success', String(this.i18n.transform('amg_vehicles_saved')));
  }

  /** All articles of type `vehicle` that are not archived, the earliest created first */
  private async readVehicles(): Promise<Article[]> {
    const vehicles: Article[] = [];
    for (let page = 0; ; page++) {
      const result = await this.articles.fetch(page, READ_PAGE_SIZE, {
        sort: {prop: 'created', dir: 'asc'},
        filter: null,
        filters: {archived: false, type: 'vehicle'},
      });
      const items = result?.payload?.items ?? [];
      vehicles.push(...items);
      if (items.length < READ_PAGE_SIZE || vehicles.length >= (result?.payload?.count ?? 0)) return vehicles;
    }
  }
}
