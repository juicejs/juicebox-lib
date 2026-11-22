import {inject, Injectable, signal} from '@angular/core';
import {CommerceService} from '../commerce.service';
import {Order} from '../commerce.types';

/**
 * The opened order, read once for the page and its tabs, and read again after a change (a state move, the paid
 * switch, an item added or removed). Provided by the order page, so each opened order has its own.
 */
@Injectable()
export class OrderStore {
  private readonly service = inject(CommerceService);

  /** The order shown; null until it is read */
  readonly order = signal<Order | null>(null);
  private orderId: string | null = null;
  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  /** Reads the order `orderId`; another order's answer that comes later is dropped */
  async load(orderId: string): Promise<void> {
    if (orderId !== this.orderId) {
      this.orderId = orderId;
      this.order.set(null);
    }
    const request = ++this.request;
    const result = await this.service.get(orderId);
    if (request !== this.request || this.orderId !== orderId || !result?.success || !result.payload) return;
    this.order.set(result.payload);
  }

  /** Reads the opened order again */
  reload(): Promise<void> {
    return this.orderId ? this.load(this.orderId) : Promise.resolve();
  }
}
