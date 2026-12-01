import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../shared/services/juice.service';
import {ArticleTexts} from '../articles.types';

/** One offer (event) of the shop, as the listing reads it to show which offers an article is in */
export interface ListedOffer {
  _id: string;
  name?: ArticleTexts;
  /** The ids of the offer's articles */
  articles?: string[];
  [key: string]: any;
}

/**
 * The offers call of the old article listing, with its service, method and arguments; the listing reads the first
 * offers to show an article's events. Other projects share the backend: keep the call as it is.
 */
@Injectable({providedIn: 'root'})
export class ArticleOffersService {
  private readonly juice = inject(Juice);

  /** A page of the offers; `page` starts at 0. The backend answers with the offers and their count, not a Result */
  fetchOffers(page: number, limit: number, query: object): Promise<{offers?: ListedOffer[]; count?: number} | null> {
    return this.juice.request('juicecommerce:offers', 'fetchOffers', [page, limit, query]);
  }
}
