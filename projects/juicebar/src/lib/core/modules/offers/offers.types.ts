// The offers module's records, as its intent (`aim/juicebar/offers/**`) defines them.

/** One offer of the shop, as the backend keeps it in its `offers` collection. (juicebar.offers) */
export interface Offer {
  _id: string;
  type?: string;
  name: Record<string, string> | string;
  slug?: Record<string, string> | string;
  shortDescription?: Record<string, string> | string;
  description?: Record<string, string> | string;
  startDate?: string | Date;
  endDate?: string | Date;
  location?: Record<string, any>;
  attributes?: Record<string, any>;
  archived?: boolean;
  public?: boolean;
  preview?: boolean;
  hashtags?: string[];
  categories?: string[];
  additional_categories?: string[];
  isPrivate?: boolean;
  articles?: string[];
  media?: string[];
  images?: string[];
  assets?: string[];
  wallets?: Record<string, any>;
  billboard?: string;
  organisation_id?: string;
  publisher_id?: string;
  owner_id?: string;
  user_id?: string;
  created?: string | Date;
  updated?: string | Date;
  [key: string]: any;
}

/** One of AMG's website contents of an offer: the top, bottom, additional top or additional bottom content. (juicebar.offers.amgcontents) */
export interface AmgContent {
  title?: Record<string, any>;
  headline?: Record<string, any>;
  subline?: Record<string, any>;
  content?: Record<string, any>;
  download?: Record<string, any>;
}

/** AMG's banner of an offer, kept in its attribute `banner_content`. (juicebar.offers.amgcontents) */
export interface AmgBanner {
  title?: Record<string, any>;
  text?: Record<string, any>;
}

/** A time of a booking calendar: a start and an end within one day. (juicebar.offers.articlebooking) */
export interface CalendarTime {
  from: string;
  to: string;
}

/** A day and a time of a booking calendar with a description: an exception to its weekly times. (juicebar.offers.articlebooking) */
export interface CalendarException {
  date: string | Date;
  time: CalendarTime;
  description?: string;
}

/** A booking calendar, as the backend keeps it and the offers service answers it. (juicebar.offers.articlebooking) */
export interface BookingCalendar {
  id: string;
  availability?: any;
  slotSize?: number;
  slotVolume?: number;
  exceptions?: CalendarException[];
}

/** What the dialog's "Save" sends for the article's first stock from this tab. (juicebar.offers.articlestocks) */
export interface FirstStockChange {
  index: number;
  quantity?: number;
  withdrawn?: number;
  purchaseLimit?: number;
  minimumPurchaseLimit?: number;
  total?: number;
  attributes?: Record<string, any>;
}

/** A customer who bought the article, as the offers service answers it. (juicebar.offers.articlevisitors) */
export interface ArticleVisitor {
  id: string;
  firstname?: string;
  lastname?: string;
  email?: string;
  quantity?: number;
  title?: string;
  asset?: Record<string, any>;
}

/** What the create page sends for the new offer. (juicebar.offers.create) */
export interface OfferCreateData {
  name: Record<string, any>;
  slug: Record<string, any>;
  shortDescription?: Record<string, any>;
  startDate?: string | Date;
  endDate?: string | Date;
  public?: boolean;
  preview?: boolean;
  location: OfferAddress;
  attributes: OfferCreateAttributes;
  archived?: boolean;
  type?: 'service' | 'attraction' | 'event' | 'hospitality' | 'training' | 'seminar';
  categories?: string[];
}

/** The address the create page sends as the offer's location. (juicebar.offers.create) */
export interface OfferAddress {
  street?: string;
  postcode?: string;
  city?: Record<string, any>;
  country?: string;
}

/** The attributes the create page sends for the new offer. (juicebar.offers.create) */
export interface OfferCreateAttributes {
  location?: string[];
  password?: string;
  coordinates?: Record<string, any>;
}

/** What the listing sends with the page and the page size when it reads the offers. (juicebar.offers.list) */
export interface OfferListFilters {
  archived: boolean;
  type?: 'service' | 'attraction' | 'event' | 'hospitality' | 'training' | 'seminar';
  category?: string;
  sort?: OfferSort;
  language?: string;
}

/** The column the listing is sorted by. (juicebar.offers.list) */
export interface OfferSort {
  prop: string;
  dir: 'asc' | 'desc';
}

/** What a header's text field searches for. (juicebar.offers.list) */
export interface OfferSearchTerm {
  property: string;
  fullText: boolean;
  language: string;
  term: string;
}

/** The filters the seating export is asked with. (juicebar.offers.list) */
export interface SeatingExportFilters {
  organisation_id: string;
  offer: Offer;
}

/** The articles related to an article, as the article keeps them in its attributes. (juicebar.offers.relatedarticles) */
export interface RelatedArticles {
  related_articles?: string[];
}

/** The vehicles content of an offer, kept in its attribute `vehicles_content`. (juicebar.offers.vehicles) */
export interface VehiclesContent {
  title?: Record<string, any>;
  headline?: Record<string, any>;
  subline?: Record<string, any>;
  selected_vehicles?: string[];
}

/** A type an offer can have, with its configuration key. (juicebar.offers) */
export interface OfferType {
  type: 'service' | 'attraction' | 'event' | 'hospitality' | 'training' | 'seminar';
  key: string;
}
