// The records of the offer's Articles tab and its dialogs, as the intent `juicebar.offers.articles` defines them.
import {ArticlePrice, ArticleStock} from '../../../articles/articles.types';

/** One article of an offer as the offers service lists it for the tab (`juicecommerce:offers#getArticles`) */
export interface OfferArticle {
  _id: string;
  /** The article's `name` */
  title?: Record<string, string> | string;
  type?: string;
  attributes?: Record<string, any>;
  stocks?: ArticleStock[];
  shortDescription?: Record<string, string> | string;
  description?: Record<string, string> | string;
  /** The article's `prices` */
  price?: ArticlePrice[];
  public?: boolean;
  /** Always empty */
  asset?: string | null;
}

/** An article's availability for a period, as its stock strategy answers it (`getArticleAvailability`) */
export interface StockAvailability {
  quantity?: number;
  withdrawn?: number;
  purchaseLimit?: number;
  total?: number;
  /** A coupon's `balance` and `total`; a ticket's time slots; a package's slots under `calendar` */
  volume?: any;
}

/** The options of the `juicecommerce:articles` configuration the offer's article screens read */
export interface OfferArticlesOptions {
  amg_articles?: boolean;
  related_articles?: boolean;
  checkZoho?: boolean;
  [key: string]: unknown;
}

/** A way the ledger can transfer an asset (`juicechain#getTransferStrategies`) */
export interface TransferStrategy {
  key: string;
  name?: string;
}

/** Someone or something an asset can be transferred to by a transfer strategy (`juicechain#getTransferStrategyTargets`) */
export interface TransferTarget {
  id: string;
  name?: string;
}
