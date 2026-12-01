import {MediaFile} from '../../shared/components/media/media.types';

/** Texts kept per language code (`en_GB`, `de_DE` …), or one text where the backend keeps a single one */
export type ArticleTexts = Record<string, string> | string;

/** One price of an article */
export interface ArticlePrice {
  term?: string;
  net: number;
  vat: string;
  currency?: string;
  gross?: number;
  enabled?: boolean;
  attributes?: Record<string, any>;
  quantities?: PriceQuantity[];
  /** The price's place in the article's list, set by the Prices tab to change it */
  index?: number;
}

/** A price for a range of quantities */
export interface PriceQuantity {
  from: number;
  to: number;
  net: number;
  gross?: number;
  enabled?: boolean;
}

/** One stock of an article, kept by a stock strategy of the backend */
export interface ArticleStock {
  strategy: string;
  quantity?: number;
  total?: number;
  withdrawn?: number;
  purchaseLimit?: number;
  minimumPurchaseLimit?: number;
  unit?: string;
  active?: boolean;
  state?: number;
  attributes?: Record<string, any>;
  index?: number;
  [key: string]: any;
}

/** One article of the shop, as the backend keeps it in its `articles` collection */
export interface Article {
  _id: string;
  type: string;
  name: ArticleTexts;
  slug?: ArticleTexts;
  shortDescription?: ArticleTexts;
  description?: ArticleTexts;
  sku?: string;
  ean?: string;
  vat?: string;
  categories?: string[];
  prices?: ArticlePrice[];
  stocks?: ArticleStock[];
  attributes?: Record<string, any>;
  images?: any[];
  documents?: any[];
  media?: any[];
  archived?: boolean;
  public?: boolean;
  active?: boolean;
  availability?: any;
  schedule?: any;
  keywords?: string[];
  organisation_id?: string;
  publisher_id?: string;
  created?: string;
  updated?: string;
  [key: string]: any;
}

/** A page of the listing: its articles, and how many there are in all */
export interface ArticlesPage {
  items: Article[];
  count: number;
}

/** One article type the project offers, from the `juicecommerce:articles` configuration's `types` */
export interface ArticleType {
  name: string;
  title?: string;
  description?: string;
  filter?: string;
  disabled?: boolean;
  type?: string;
}

/** The `juicecommerce:articles` configuration's options */
export interface ArticlesOptions {
  types?: ArticleType[];
  CSconfig?: boolean;
  filterChannel?: boolean;
  disableArticleCreation?: boolean;
  filterArchived?: boolean;
  removeAvailability?: boolean;
  removeQuantity?: boolean;
  checkStripe?: boolean;
  showPublicStatus?: boolean;
  [key: string]: any;
}

/** One VAT rate, a configuration of the schema `pricing:vat` */
export interface VatRate {
  key: string;
  name?: string;
  value: number;
  [key: string]: any;
}

/** A filter's term, as the backend's providers take it */
export interface ArticleSearchTerm {
  property: string;
  term: string;
  fullText: boolean;
  language: string | boolean;
  languages?: string[] | null;
}

/** The listing's sort */
export interface ArticleSort {
  prop: string;
  dir: 'asc' | 'desc' | string;
}

/** A start and an end; either may be empty */
export interface AvailabilityPeriod {
  from?: Date | string | null;
  till?: Date | string | null;
}

/** The article's availability, as the article keeps it in `availability` */
export interface ArticleAvailability {
  /** The general availability the tab shows */
  range?: AvailabilityPeriod;
  /** Kept beside it and only passed through by the tab */
  date?: AvailabilityPeriod;
}

/** One property of an article, kept in its `properties`: a group of characteristics */
export interface ArticleProperty {
  elements?: ArticleCharacteristic[];
}

/** One characteristic of an article's property: a text, or one per language; a value may be a list of those */
export interface ArticleCharacteristic {
  ref?: string;
  name?: ArticleTexts;
  value?: ArticleTexts | ArticleTexts[];
  unit?: string;
}

/** What the form sends for the new article's stock */
export interface StockSetup {
  /** The key of a stock strategy the backend offers for the article's type */
  strategy: string;
  quantity: number;
  /** The values of the strategy's parameters; an asset parameter holds the asset's id */
  params: Record<string, unknown>;
}

/** The delivery fields of one stock of an article, as Carl Stahl's import stores them on the stock */
export interface StockDelivery {
  deliveryStrategy?: string;
  delivery?: number;
}

/** One image or document of an article, as Carl Stahl's import stores it in the article's `images` or `documents` */
export interface ArticleFile {
  id: string;
  description?: string;
  type?: string;
  fileType?: string;
  url?: string;
  small?: string;
  medium?: string;
  local?: boolean;
  active?: boolean;
}

/** One tile of the Redirects tab, kept in the record's `redirects` attribute */
export interface ArticleRedirect {
  title?: Record<string, string>;
  url?: Record<string, string>;
  /** The media the backend stored for the tile; its `fullPath` is the image's address */
  image?: MediaFile;
  imageName?: string;
}

/** A start and an end */
export interface TimeRange {
  from?: Date | string;
  till?: Date | string;
}

/** The shortest and the longest time frame of a scheduled date */
export interface ScheduleTimeFrame {
  min?: TimeRange;
  max?: TimeRange;
}

/** One date of an article's schedule; the tab sets `from`, `till` and `quantity`, on one day */
export interface ScheduleDate {
  _id?: string;
  weekday?: string;
  from?: Date | string;
  till?: Date | string;
  quantity?: number;
  timeFrame?: ScheduleTimeFrame;
}

/** The article's schedule, as the article keeps it in `schedule` */
export interface ArticleSchedule {
  fixed?: boolean;
  dates?: ScheduleDate[];
}

/** An article's SEO values (its `seo` attribute), one value per language code for each */
export interface ArticleSeo {
  title?: Record<string, string>;
  description?: Record<string, string>;
  canonical?: Record<string, string>;
  meta_robots?: Record<string, string>;
  schema?: Record<string, string>;
  sitemap?: Record<string, boolean | string>;
}

/** What "Edit stock" sends for one stock; the withdrawn quantity is not sent */
export interface StockChange {
  /** The stock's place among the article's stocks */
  index: number;
  quantity: number;
  purchaseLimit?: number;
  minimumPurchaseLimit?: number;
  total?: number;
  /** Every attribute the stock had, with the values given */
  attributes: Record<string, unknown>;
}

/** An asset of the project's ledger (JuiceChain), as the ledger answers it */
export interface ArticleLedgerAsset {
  _id: string;
  name?: string;
  /** The kind of asset, such as `ticket` or `voucher` */
  type?: string;
  master?: boolean;
  /** How many the asset was issued with */
  amount?: number;
  /** How many a wallet holds */
  quantity?: number;
  /** How many tickets the asset may issue, and has issued */
  nfaQuantity?: number;
  nfaCount?: number;
  archived?: boolean;
  strategy?: {key?: string; params?: {activeTicketsNumber?: number} & Record<string, unknown>};
  /** The asset's content properties, each with its value (a voucher's `min_price`, `max_price`, its `title` …) */
  content?: Record<string, {value?: any} & Record<string, any>>;
  [key: string]: unknown;
}
