import {DIALOG_DATA} from '@angular/cdk/dialog';
import {Component, computed, inject, signal} from '@angular/core';
import {
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogContentComponent,
  DialogTitleComponent,
  IconComponent,
  SortState,
} from '../../../../../ui-components';
import {sortRows} from '../../../articles/table-sort';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {PRODUCT_STATE_ICONS} from './amg-deals-shared';
import {ZohoDeal} from './amg-deals.types';

/**
 * A deal's details: its contacts under "Guests" and its products under "Options", titled with the customer's name.
 * The ×, a click outside and Escape close it; it changes nothing.
 */
@Component({
  selector: 'app-deal-details-dialog',
  templateUrl: './deal-details-dialog.component.html',
  styleUrl: './deal-details-dialog.component.scss',
  imports: [DialogTitleComponent, DialogContentComponent, DataTableComponent, CellDefDirective, IconComponent, OffersTranslationPipe],
  providers: [OffersTranslationPipe],
})
export class DealDetailsDialogComponent {
  protected readonly deal = inject<ZohoDeal>(DIALOG_DATA);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly label = (key: string) => String(this.i18n.transform(key));

  private readonly contactKeys = ['name', 'role', 'email', 'mobile', 'address', 'birthdate'] as const;

  /** The contacts' cells as stored; one a contact lacks stays empty */
  protected readonly contacts = (this.deal?.contacts ?? []).map(contact =>
    Object.fromEntries(this.contactKeys.map(key => [key, contact?.[key] ?? ''])));
  protected readonly products = (this.deal?.products ?? []).map(product => ({
    state: product.state ?? '',
    name: product.name ?? '',
    places: product.places ?? '',
    price: product.price ?? '',
    icon: PRODUCT_STATE_ICONS[product.state ?? ''] ?? null,
  }));
  /** A header click sorts the rows here, as the old dialog's table headers did */
  protected readonly contactSort = signal<SortState>({prop: '', dir: ''});
  protected readonly productSort = signal<SortState>({prop: '', dir: ''});
  protected readonly sortedContacts = computed(() => sortRows(this.contacts, this.contactSort()));
  protected readonly sortedProducts = computed(() => sortRows(this.products, this.productSort()));
  protected readonly contactColumns: ColumnConfig[] = this.contactKeys.map(key => ({key, label: this.label(key), sortable: true}));
  protected readonly productColumns: ColumnConfig[] = [
    {key: 'state', label: this.label('state'), width: '80px', align: 'center', ellipsis: false, sortable: true},
    {key: 'name', label: this.label('name'), sortable: true},
    {key: 'places', label: this.label('places'), sortable: true},
    {key: 'price', label: this.label('price'), sortable: true},
  ];
}
