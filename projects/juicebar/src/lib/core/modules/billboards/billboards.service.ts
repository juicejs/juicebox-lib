import {inject, Injectable} from '@angular/core';
import {Juice} from '../../shared/services/juice.service';
import {Result} from '../../shared/types/Result';
import {Billboard, BillboardCreateData, BillboardListOptions, BillboardsPage} from './billboards.types';

/** The backend service the module talks to */
const SERVICE = 'juicecommerce:billboards';
/** The backend's HTTP routes for billboards */
const ROUTE = '/juicebox/billboards';

/**
 * Every billboard call of the old admin: its `BillboardsService` (HTTP routes and service calls) and the service calls
 * its screens made directly. Other projects share the backends: keep the services, routes, method names, argument
 * order and payloads exactly as the old admin sent them.
 */
@Injectable({providedIn: 'root'})
export class BillboardsService {
  private readonly juice = inject(Juice);

  /** A page of billboards through the service, as the old listing read them; `page` starts at 0 */
  fetchBillboards(page: number, pageSize: number, options: BillboardListOptions): Promise<BillboardsPage> {
    return this.juice.request(SERVICE, 'fetch', [page, pageSize, options]);
  }

  /** The billboard with the id; `generatePreviewUrl` also asks for its preview link, in `language` where given */
  get(id: string, options: {generatePreviewUrl?: boolean, language?: string} = {}): Promise<Result<Billboard>> {
    return this.juice.request(SERVICE, 'fetchOne', [id, options]);
  }

  /** Creates a billboard through the service, as the old create page did */
  createBillboard(data: BillboardCreateData): Promise<Result<Billboard>> {
    return this.juice.request(SERVICE, 'createBillboard', [data]);
  }

  /** Deletes a billboard through the service, as the old listing did */
  removeBillboard(id: string): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'deleteBillboard', [id]);
  }

  /** Sets the given properties (dotted paths allowed, such as `attributes.contact`) on the billboard */
  updateBillboard(id: string, data: Record<string, unknown>): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'updateBillboard', [id, data]);
  }

  /** Adds, edits or removes an opening time: `{newTime, weekday}`, `{editTime, weekday, time}` or `{removeTime, weekday}` */
  manageOpeningTimes(id: string, data: Record<string, unknown>): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'manageOpeningTimes', [id, data]);
  }

  /** Adds articles or offers to the billboard */
  addtoBillboard(id: string, data: Record<string, unknown>): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'addtoBillboard', [id, data]);
  }

  /** Takes an article out of the billboard through the service, as the old Articles tab did */
  removeArticle(id: string, articleId: string): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'deleteArticle', [id, articleId]);
  }

  /** Takes an offer out of the billboard through the service, as the old Offers tab did */
  removeOffer(id: string, offerId: string): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'deleteOffer', [id, offerId]);
  }

  addMedia(id: string, media: unknown): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'addMedia', [id, media]);
  }

  removeMedia(id: string, media: unknown): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'removeMedia', [id, media]);
  }

  updateMedia(id: string, mediaId: string, data: unknown): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'updateMedia', [id, mediaId, data]);
  }

  /** A page of billboards through the HTTP route; `page` starts at 0 */
  fetch(page: number, pageSize: number, options: unknown): Promise<any> {
    return this.juice.getHttpUtil().post(ROUTE + '/fetch/' + page + '/' + pageSize, options);
  }

  /** Creates a billboard through the HTTP route */
  create(billboard: unknown): Promise<any> {
    return this.juice.getHttpUtil().post(ROUTE, {billboard});
  }

  /** Deletes a billboard through the HTTP route */
  deleteBillboard(id: string): Promise<any> {
    return this.juice.getHttpUtil().delete(ROUTE + '/' + id);
  }

  /** Takes an article out of the billboard through the HTTP route */
  deleteArticle(id: string, articleId: string): Promise<any> {
    return this.juice.getHttpUtil().delete(ROUTE + '/articles/' + id + '/' + articleId);
  }

  /** Takes an offer out of the billboard through the HTTP route */
  deleteEvent(id: string, offerId: string): Promise<any> {
    return this.juice.getHttpUtil().delete(ROUTE + '/events/' + id + '/' + offerId);
  }
}
