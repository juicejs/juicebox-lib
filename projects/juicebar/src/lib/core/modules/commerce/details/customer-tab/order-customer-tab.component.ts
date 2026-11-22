import {Location} from '@angular/common';
import {Component, computed, effect, inject, OnInit, signal} from '@angular/core';
import {Router} from '@angular/router';
import {ButtonComponent, CardComponent, FormFieldComponent, InputDirective, LabelComponent} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {EntitiesService} from '../../../entities/entities.service';
import {Entity} from '../../../entities/entities.types';
import {COMMERCE_URL} from '../../commerce-shared';
import {OrderAddress} from '../../commerce.types';
import {CommerceTranslationPipe} from '../../i18n/commerce.translation';
import {OrderStore} from '../order-store';

/**
 * The Customer tab: the order's customer, read from the customers module, and the order's billing and shipping
 * address; nothing here can be changed. "Open customer" opens the customer's page in a new browser tab.
 */
@Component({
  selector: 'app-order-customer-tab',
  templateUrl: './order-customer-tab.component.html',
  styleUrl: '../../commerce-form.scss',
  imports: [CardComponent, FormFieldComponent, LabelComponent, InputDirective, ButtonComponent, CommerceTranslationPipe],
  providers: [CommerceTranslationPipe],
})
export class OrderCustomerTabComponent implements OnInit {
  private readonly store = inject(OrderStore);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly entities = inject(EntitiesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(CommerceTranslationPipe);

  /** The order the page read */
  protected readonly order = this.store.order;
  /** The customer read last, so it is read once per order */
  private customerId: string | null = null;
  protected readonly customer = signal<Entity | null>(null);
  protected readonly attributes = computed(() => (this.customer()?.attributes ?? {}) as Record<string, string | undefined>);
  /** The phone after the customer's calling number, where it has one */
  protected readonly phone = computed(() => {
    const customer = this.customer();
    if (!customer) return '';
    const callingNumber = this.attributes()['callingNumber'];
    return callingNumber ? `${callingNumber}${customer.phone ?? ''}` : (customer.phone ?? '');
  });
  protected readonly addresses = computed(() => {
    const order = this.order();
    return [
      {label: 'billingAddress', address: order?.billingAddress ?? {}},
      {label: 'shippingAddress', address: order?.shippingAddress ?? {}},
    ] satisfies Array<{label: string; address: OrderAddress}>;
  });

  constructor() {
    // The order's customer, read from the customers module once the order is known
    effect(() => {
      const customerId = this.order()?.customer_id;
      if (customerId && customerId !== this.customerId) {
        this.customerId = customerId;
        void this.loadCustomer(customerId);
      }
    });
  }

  ngOnInit(): void {
    this.juicebox.navigationEvent({
      location: this.i18n.transform('commerces'),
      subject: this.i18n.transform('customer'),
      link: COMMERCE_URL,
    });
  }

  private async loadCustomer(customerId: string): Promise<void> {
    const customer = await this.entities.get(customerId);
    if (customer?.success && customer.payload && this.customerId === customerId) this.customer.set(customer.payload);
  }

  protected openCustomer(): void {
    const customerId = this.order()?.customer_id;
    if (!customerId) return;
    const url = this.router.serializeUrl(this.router.createUrlTree(['/main/entities/details', customerId, 'details-entity']));
    window.open(this.location.prepareExternalUrl(url), '_blank');
  }
}
