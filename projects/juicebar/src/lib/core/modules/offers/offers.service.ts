import {inject, Injectable} from '@angular/core';
import {Juice} from '../../shared/services/juice.service';
import {JuiceboxService} from '../../shared/services/Juicebox.service';
import {Result} from '../../shared/types/Result';
import {Offer, OfferType} from './offers.types';

/** The backend service the module talks to */
const SERVICE = 'juicecommerce:offers';
/** AMG's dashboard service; only AMG's backend has it */
const DASHBOARD = 'dashboard-service';

/** The offer types the old admin offered, in its order */
const OFFER_TYPES: readonly OfferType[] = [
  {type: 'service', key: 'offer:service'},
  {type: 'attraction', key: 'offer:attraction'},
  {type: 'event', key: 'offer:event'},
  {type: 'hospitality', key: 'offer:hospitality'},
  {type: 'training', key: 'offer:training'},
  {type: 'seminar', key: 'offer:seminar'},
];

/**
 * Every offer call of the old admin's `OffersService`, with its name, arguments and payloads, for this module and for
 * the project's other modules (billboards, bookings …), which use it the same way. Other projects share the backend:
 * keep the services, the method names, the argument order and the payloads as they are.
 */
@Injectable({providedIn: 'root'})
export class OffersService {
  private readonly juice = inject(Juice);
  private readonly juicebox = inject(JuiceboxService);

  /**
   * The offer with the id, as the backend answers it (the offer itself, not a result); `generatePreviewLink` also
   * builds its preview link, in `language` where given
   */
  get(id: string, options?: {generatePreviewLink?: boolean, language?: string | boolean}): Promise<Offer | null> {
    return this.juice.request(SERVICE, 'getOffer', [id, options ?? {}]);
  }

  createOffer(data: Record<string, unknown>): Promise<Result<Offer>> {
    return this.juice.request(SERVICE, 'createOffer', [data]);
  }

  updateOffer(id: string, data: Record<string, unknown>): Promise<any> {
    return this.juice.request(SERVICE, 'updateOffer', [id, data]);
  }

  /** A page of offers through the service, as the old listing read them; `page` starts at 0 */
  fetchOffers(page: number, limit: number, query: Record<string, unknown>): Promise<any> {
    return this.juice.request(SERVICE, 'fetchOffers', [page, limit, query]);
  }

  /** Offers whose property holds the term, as the listing's header search reads them; `page` starts at 0 */
  searchOffers(page: number, pageSize: number, params: unknown, options: unknown): Promise<any> {
    return this.juice.request(SERVICE, 'searchOffers', [page, pageSize, params, options]);
  }

  deleteOffer(id: string): Promise<any> {
    return this.juice.getHttpUtil().delete('/juicebox/offers/' + id);
  }

  /** An offer image's address */
  fetchImage(offerId: string, id: string): string {
    return this.juicebox.getEndPoint() + '/juicebox/offers/image/' + offerId + '/' + id;
  }

  addMedia(offerId: string, media: unknown): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'addMedia', [offerId, media]);
  }

  removeMedia(offerId: string, media: unknown): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'removeMedia', [offerId, media]);
  }

  updateMedia(offerId: string, mediaId: string, data: unknown): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'updateMedia', [offerId, mediaId, data]);
  }

  uploadImage(id: string, image: unknown): Promise<any> {
    return this.juice.request(SERVICE, 'uploadLogo', [id, image]);
  }

  deleteImage(id: string, imageId: string): Promise<any> {
    return this.juice.request(SERVICE, 'deleteImage', [id, imageId]);
  }

  /** Sets the given attributes on the offer; the others stay as stored */
  updateAttributes(id: string, data: Record<string, unknown>): Promise<Result<Offer>> {
    return this.juice.request(SERVICE, 'updateAttributes', [id, data]);
  }

  /** A page of offers through the HTTP route; `page` starts at 0 */
  fetch(page: number, pageSize: number, options: unknown): Promise<any> {
    return this.juice.getHttpUtil().post('/juicebox/offers/fetch/' + page + '/' + pageSize, options);
  }

  addCategory(offerId: string, data: unknown): Promise<any> {
    return this.juice.getHttpUtil().put('/juicebox/offers/categories/' + offerId, data);
  }

  deleteArticle(id: string, article: string): Promise<any> {
    return this.juice.getHttpUtil().delete('/juicebox/offers/articles/' + id + '/' + article);
  }

  /** The offer's articles; `options.filters.archived` lists the archived ones, else those not archived */
  fetchArticles(id: string, options: unknown): Promise<any> {
    return this.juice.request(SERVICE, 'getArticles', [id, options]);
  }

  getArticleAvailability(id: string, options: unknown): Promise<any> {
    return this.juice.request(SERVICE, 'getArticleAvailability', [id, options]);
  }

  getArticle(articleId: string): Promise<any> {
    return this.juice.getHttpUtil().get('/juicebox/offers/article/' + articleId);
  }

  createArticle(offerId: string, data: unknown): Promise<any> {
    return this.juice.getHttpUtil().post('/juicebox/offers/article/' + offerId, data);
  }

  /** Changes an offer's article; the backend sets each property sent as it is (attributes as a whole) */
  updateArticle(articleId: string, data: Record<string, unknown>): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'updateArticle', [articleId, data]);
  }

  /** Sets the given attributes on the article; the others stay as stored */
  updateArticleAttributes(articleId: string, data: Record<string, unknown>): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'updateArticleAttributes', [articleId, data]);
  }

  removeArticleFromOffer(offerId: string, articleId: string): Promise<Result<string>> {
    return this.juice.request(SERVICE, 'removeArticleFromOffer', [offerId, articleId]);
  }

  /** Adds an existing article to the offer */
  addArticle(offerId: string, articleId: string): Promise<Result<boolean>> {
    return this.juice.request(SERVICE, 'addArticle', [offerId, articleId]);
  }

  saveAvailability(articleId: string, availability: unknown): Promise<any> {
    return this.juice.getHttpUtil().post('/juicebox/offers/article/' + articleId + '/availability', availability);
  }

  /** An offer article image's address */
  fetchArticleImage(articleId: string, id: string): string {
    return this.juicebox.getEndPoint() + '/juicebox/offers/article/' + articleId + '/image/' + id;
  }

  uploadArticleImage(id: string, image: unknown, offerId: string): Promise<any> {
    return this.juice.getHttpUtil().upload('/juicebox/offers/article/' + id + '/image/' + offerId, image);
  }

  deleteAsset(id: string, asset: string): Promise<any> {
    return this.juice.getHttpUtil().delete('/juicebox/offers/assets/' + id + '/' + asset);
  }

  getCalendar(id: string): Promise<any> {
    return this.juice.getHttpUtil().get('/juicebox/offers/calendar/' + id);
  }

  updateCalendar(id: string, data: unknown): Promise<any> {
    return this.juice.getHttpUtil().post('/juicebox/offers/calendar/update/' + id, data);
  }

  /** Offers matching the query, through the HTTP route */
  search(query: Array<{property: string, fullText: boolean, language: string, term: string}>, options: unknown,
         page: number, pagesize: number): Promise<any> {
    return this.juice.getHttpUtil().post('/juicebox/offers/search/' + page + '/' + pagesize, {query, options});
  }

  fetchArticleVisitors(page: number, pageSize: number, articleId: string): Promise<any> {
    return this.juice.request(SERVICE, 'fetchArticleVisitors', [page, pageSize, articleId]);
  }

  getOfferVisitors(page: number, pageSize: number, offerId: string): Promise<any> {
    return this.juice.request(SERVICE, 'fetchOfferVisitors', [page, pageSize, offerId]);
  }

  /** The offer types, each with its configuration key */
  getOfferTypes(): OfferType[] {
    return OFFER_TYPES.map(type => ({...type}));
  }

  getDashboardReport(offerId: string, update?: boolean): Promise<any> {
    return this.juice.request(DASHBOARD, 'getDashboardReport', [offerId, update]);
  }

  calculateWaitingList(offerId: string, projectId: unknown, eventCode: unknown): Promise<any> {
    return this.juice.request(DASHBOARD, 'calculateWaitingList', [offerId, projectId, eventCode]);
  }

  filterStates(bookings: unknown, state: string, projectId?: unknown, eventCode?: unknown, offerId?: string): Promise<any> {
    return this.juice.request(DASHBOARD, 'filterStates', [bookings, state, projectId, eventCode, offerId]);
  }

  filterArticlesByProjectId(bookings: unknown, projectId: unknown, offerId: string): Promise<any> {
    return this.juice.request(DASHBOARD, 'filterArticlesByProjectId', [bookings, projectId, offerId]);
  }

  filterArticlesByEventCode(bookings: unknown, eventCode: unknown, offerId: string): Promise<any> {
    return this.juice.request(DASHBOARD, 'filterArticlesByEventCode', [bookings, eventCode, offerId]);
  }
}
