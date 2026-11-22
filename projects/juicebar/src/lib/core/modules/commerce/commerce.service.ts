import {HttpClient} from '@angular/common/http';
import {inject, Injectable} from '@angular/core';
import {firstValueFrom} from 'rxjs';
import {Juice} from '../../shared/services/juice.service';
import {Result} from '../../shared/types/Result';
import {
  Article,
  Calendar,
  LedgerAsset,
  NewAttributeField,
  Offer,
  Order,
  OrderFetchOptions,
  OrderPage,
  OrderSearchTerm,
  TicketAvailability,
} from './commerce.types';

/** The backend service of the orders */
const SERVICE = 'juicecommerce:commerce';

/**
 * Every backend call of the commerce module, as the old juicebox made them. Other projects share the backend: keep
 * the services, the method names, the argument order and the payloads exactly as they are.
 */
@Injectable({providedIn: 'root'})
export class CommerceService {
  private readonly juice = inject(Juice);
  private readonly http = inject(HttpClient);

  get(orderId: string): Promise<Result<Order>> {
    return this.juice.request(SERVICE, 'get', [orderId]);
  }

  /** `page` starts at 0 */
  fetch(page: number, pageSize: number, options: OrderFetchOptions): Promise<Result<OrderPage>> {
    return this.juice.request(SERVICE, 'fetch', [page, pageSize, options]);
  }

  /** Creates an order for a customer in a workflow; answers the new order's id */
  createCommerce(customerId: string, workflow: string): Promise<Result<string>> {
    return this.juice.request(SERVICE, 'createCommerce', [customerId, workflow]);
  }

  /** Stores the values given in the order's attributes; the others stay */
  updateAttributes(orderId: string, data: Record<string, unknown>): Promise<Result<Order>> {
    return this.juice.request(SERVICE, 'updateAttributes', [orderId, data]);
  }

  addItem(orderId: string, articleId: string, quantity: number, volume: unknown, attributes: unknown): Promise<Result> {
    return this.juice.request(SERVICE, 'insert', [orderId, articleId, quantity, volume, attributes]);
  }

  removeItem(orderId: string, itemId: string): Promise<Result> {
    return this.juice.request(SERVICE, 'remove', [orderId, itemId]);
  }

  /** Installs a `juicecommerce:commerce:attribute` configuration */
  createAttribute(data: NewAttributeField): Promise<Result> {
    return this.juice.request(SERVICE, 'createAttribute', [data]);
  }

  /** The order's invoice as a PDF (needs `invoice:role`) */
  printInvoice(orderId: string): Promise<Blob> {
    return this.juice.requestBinary('marketplace:invoice', 'generateInvoice', [orderId]);
  }

  /** The states the order can move to from where it stands (needs only a session) */
  getAvailableStates(orderId: string, data: {workflow?: string}): Promise<Result<string[]>> {
    return this.juice.request('juicebox:workflow:service', 'getAvailableStates', [orderId, data]);
  }

  /** Moves the order to the state given as `process` (needs only a session) */
  changeState(orderId: string, data: {workflow?: string; process: string | undefined; options: string}): Promise<Result<{success?: boolean}>> {
    return this.juice.request('juicebox:workflow:service', 'switchState', [orderId, data]);
  }

  fetchArticles(page: number, pageSize: number, options: {sort: {prop: string; dir: string}; filter: OrderSearchTerm[]; filters: Record<string, unknown>}): Promise<Result<{items: Article[]; count: number}>> {
    return this.juice.request('juicecommerce:articles', 'fetch', [page, pageSize, options]);
  }

  getArticle(articleId: string): Promise<Result<Article>> {
    return this.juice.request('juicecommerce:articles', 'fetchById', [articleId]);
  }

  /** The offers matching `search`; the backend answers `{items}` without the usual result around it */
  searchOffers(page: number, pageSize: number, search: OrderSearchTerm, filters: {archived: boolean}): Promise<{items?: Offer[]} | null> {
    return this.juice.request('juicecommerce:offers', 'searchOffers', [page, pageSize, search, filters]);
  }

  /** An offer's articles; the backend answers the list itself */
  getOfferArticles(offerId: string): Promise<Article[] | null> {
    return this.juice.request('juicecommerce:offers', 'getArticles', [offerId, {}]);
  }

  getAsset(assetId: string): Promise<Result<LedgerAsset>> {
    return this.juice.request('juicechain:assets', 'get', [assetId]);
  }

  /** A unit's ticket as a PDF (needs `assets:role` and its `update` permission) */
  generateOfflineTicket(assetId: string | undefined, customerId: string | undefined, payload: unknown): Promise<Blob> {
    return this.juice.requestBinary('juicechain:assets', 'generateOfflineTicket', [assetId, customerId, payload, '']);
  }

  /** What is still free of a ticket asset: a day's slots for a calendar ticket, the free seats for a seated one */
  getAvailability(assetId: string, volume: {start?: number; end?: number}): Promise<Result<TicketAvailability>> {
    return this.juice.request('juice:tickets', 'getAvailability', [assetId, volume]);
  }

  getCalendar(calendarId: string): Promise<Result<Calendar>> {
    return this.juice.request('calendar', 'get', [calendarId]);
  }

  /** A seated ticket's room plan: its seating, then the seating's room plan */
  async getRoomPlan(seatingId: string): Promise<{media?: Array<{fullPath?: string}>} | null> {
    const seating = await this.juice.request('seating-visitor', 'get', [seatingId]);
    if (!seating?.payload) return null;
    const plan = await this.juice.request('room-plan', 'getRoomPlan', [seating.payload.room_plan, {}]);
    return plan?.payload ?? null;
  }

  /** A room plan's drawing, an SVG file the media service keeps */
  downloadPlan(fullPath: string): Promise<string> {
    return firstValueFrom(this.http.get(`${this.juice.getEndPoint()}/${fullPath}`, {responseType: 'text'}));
  }
}
