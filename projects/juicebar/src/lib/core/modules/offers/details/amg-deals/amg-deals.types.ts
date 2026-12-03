// The records of AMG's deals page, as its intent (`aim/juicebar/offers/amgdeals`) defines them.

/** One contact of a deal. (juicebar.offers.amgdeals) */
export interface DealContact {
  name?: string;
  role?: string;
  email?: string;
  mobile?: string;
  address?: string;
  birthdate?: string;
  nationality?: string;
  language?: string;
  allergies?: string;
  sanktionsprufung?: string;
  sanktionsprufungsdatum?: string;
}

/** One product of a deal. (juicebar.offers.amgdeals) */
export interface DealProduct {
  name?: string;
  full_name?: string;
  state?: string;
  places?: number;
  price?: number;
  project_id?: string;
}

/** One deal of the report. (juicebar.offers.amgdeals) */
export interface ZohoDeal {
  name?: string;
  state?: string;
  event_name?: string;
  places?: number;
  customer?: {name?: string; address?: string; email?: string; phone?: string; [key: string]: unknown};
  origin?: string;
  summary?: number;
  url?: string;
  contacts?: DealContact[];
  products?: DealProduct[];
}

/** AMG's report of an offer's deals in Zoho, as the backend gives it. (juicebar.offers.amgdeals) */
export interface ZohoEventReport {
  deals?: ZohoDeal[];
  /** A count per deal state, keyed by the state's name in Zoho */
  states?: Record<string, number>;
  /** A count per product, keyed by its name */
  products?: Record<string, number>;
  updated?: string | Date;
}

/** The state buttons of the deals page */
export type DealFilter = 'all' | 'paid' | 'booked' | 'reserved' | 'new' | 'storno';
