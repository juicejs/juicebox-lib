import {DatePipe} from '@angular/common';
import {Component, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {CellDefDirective, ColumnConfig, DataTableComponent, PageEvent} from '../../../../ui-components';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {EntitiesService} from '../../entities/entities.service';
import {CommerceService} from '../commerce.service';
import {Order} from '../commerce.types';
import {CommerceTranslationPipe} from '../i18n/commerce.translation';
import {searchTerm} from '../commerce-shared';

const PAGE_SIZE = 10;

/**
 * The Purchases tab commerce adds to an opened customer: the orders of the staff member's organisation whose customer
 * e-mail address contains the customer's, 10 to a page.
 */
@Component({
  selector: 'app-customer-purchases',
  templateUrl: './customer-purchases.component.html',
  imports: [DatePipe, DataTableComponent, CellDefDirective, CommerceTranslationPipe],
  providers: [CommerceTranslationPipe],
})
export class CustomerPurchasesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(CommerceService);
  private readonly entities = inject(EntitiesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(CommerceTranslationPipe);
  private readonly customerId = this.route.parent?.snapshot.paramMap.get('id') ?? null;

  protected readonly pageSize = PAGE_SIZE;
  protected readonly page = signal(1);
  protected readonly count = signal(0);
  protected readonly rows = signal<Order[]>([]);
  protected readonly columns: ColumnConfig[] = [
    {key: 'number', label: String(this.i18n.transform('number')), sortable: false, listRole: 'name'},
    {key: 'updated', label: String(this.i18n.transform('date')), sortable: false},
    {key: 'state', label: String(this.i18n.transform('state')), sortable: false},
    {key: 'total', label: String(this.i18n.transform('total_price')), sortable: false, align: 'right'},
    {key: 'items', label: String(this.i18n.transform('amount_of_items')), sortable: false, align: 'right'},
  ];
  /** The customer's e-mail address, read once; null until the customer is read */
  private email: string | null = null;
  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  /** The customer once, then the first page of the orders whose customer e-mail address contains the customer's */
  async ngOnInit(): Promise<void> {
    if (!this.customerId) return;
    const customer = await this.entities.get(this.customerId);
    if (!customer?.success || !customer.payload) return;
    this.juicebox.navigationEvent({
      location: this.i18n.transform('customers'),
      subject: `${customer.payload.firstname ?? ''} ${customer.payload.lastname ?? ''}`,
      link: '/main/entities',
    });
    this.email = customer.payload.email ?? '';
    await this.fetch();
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
    void this.fetch();
  }

  private async fetch(): Promise<void> {
    if (this.email === null) return;
    const request = ++this.request;
    const result = await this.service.fetch(this.page() - 1, PAGE_SIZE, {
      filter: [{...searchTerm('email', this.email), languages: undefined}],
    });
    if (request !== this.request || !result?.success) return;
    this.rows.set(result.payload?.items ?? []);
    this.count.set(result.payload?.count ?? 0);
  }
}
