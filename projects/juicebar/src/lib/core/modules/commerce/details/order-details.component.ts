import {Component, computed, effect, inject, OnDestroy, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, NavigationEnd, Router, RouterOutlet} from '@angular/router';
import {filter} from 'rxjs';
import {TabComponent, TabsComponent} from '../../../../ui-components';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {COMMERCE_URL} from '../commerce-shared';
import {CommerceTranslationPipe} from '../i18n/commerce.translation';
import {OrderStore} from './order-store';

interface OrderTab {
  route: string;
  label: string;
}

/**
 * An opened order: its number as the page's header and its tabs, Details, Attributes, Items, Customer (only for an
 * order with a customer) and State logs. It opens on Details.
 */
@Component({
  selector: 'app-order-details',
  templateUrl: './order-details.component.html',
  styleUrl: './order-details.component.scss',
  imports: [RouterOutlet, TabsComponent, TabComponent],
  // The tabs share the order this page reads (OrderStore), instead of each reading it again
  providers: [CommerceTranslationPipe, OrderStore],
})
export class OrderDetailsComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly juicebox = inject(JuiceboxService);
  private readonly store = inject(OrderStore);
  private readonly i18n = inject(CommerceTranslationPipe);

  /** The order shown; the tabs are created anew for another one */
  protected readonly orderId = signal<string | null>(null);
  private readonly order = this.store.order;
  protected readonly selectedTabIndex = signal(0);
  private destroyed = false;

  protected readonly tabs = computed<OrderTab[]>(() => {
    const tabs = [
      {route: 'details-commerce', label: 'details'},
      {route: 'attributes-commerce', label: 'attributes'},
      {route: 'items-commerce', label: 'items'},
      ...(this.order()?.customer_id ? [{route: 'customer-commerce', label: 'customer'}] : []),
      {route: 'state-logs-commerce', label: 'state-logs'},
    ];
    return tabs.map(tab => ({...tab, label: String(this.i18n.transform(tab.label))}));
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const id = params.get('id');
      this.orderId.set(id);
      if (id) void this.store.load(id);
    });
    // The header follows the order as it is read, and read again (a cart gets its number later)
    effect(() => {
      const order = this.order();
      if (!order || this.destroyed) return;
      this.syncTab();
      // A cart has no number yet: no header until it gets one, rather than an empty one
      this.juicebox.setPageHeader(order.number ? {scope: `${COMMERCE_URL}/details/${order._id}`, title: order.number} : null);
    });
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.syncTab());
    this.syncTab();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.juicebox.setPageHeader(null);
  }

  protected onTabChange(index: number): void {
    const tab = this.tabs()[index];
    if (tab) void this.router.navigate([tab.route], {relativeTo: this.route});
  }

  /** The tab of the route shown, also when it was opened by its address */
  private syncTab(): void {
    const segment = this.route.snapshot.firstChild?.url[0]?.path;
    const index = this.tabs().findIndex(tab => tab.route === segment);
    if (index !== -1) this.selectedTabIndex.set(index);
  }
}
