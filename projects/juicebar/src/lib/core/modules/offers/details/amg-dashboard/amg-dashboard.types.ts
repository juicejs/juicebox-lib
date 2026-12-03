// The records of AMG's dashboard tab, as its intent (`aim/juicebar/offers/amgdashboard`) defines them.

/** One guest of a booking in AMG's dashboard report. (juicebar.offers.amgdashboard) */
export interface DashboardGuest {
  name?: string;
  role?: string;
  internal_participant?: boolean;
  email?: string;
  mobile?: string;
  address?: string;
  birthdate?: string;
  nationality?: string;
  language?: string;
  allergies?: string;
  sanction_list?: {approved?: boolean; timestamp?: string | Date | null};
}

/** One service booked in a booking of AMG's dashboard report. (juicebar.offers.amgdashboard) */
export interface BookingService {
  article_id?: string;
  name?: Record<string, string> | string;
  status?: string;
  type?: string;
  places?: number;
  price?: number;
}

/** One booking in AMG's dashboard report. (juicebar.offers.amgdashboard) */
export interface DashboardBooking {
  _id: string;
  number?: number;
  name?: string;
  state?: string;
  icon?: string;
  manual?: boolean;
  places?: number;
  amount?: number;
  customer?: {firstname?: string; lastname?: string; address?: string; email?: string; phone?: string};
  guests?: DashboardGuest[];
  services?: BookingService[];
  project_number?: string;
  event_code?: string;
}

/** One of the offer's articles that are not events, with the places booked of it. (juicebar.offers.amgdashboard) */
export interface AdditionalArticle {
  name?: Record<string, string>;
  type?: string;
  places?: number;
  project_number?: string;
  event_code?: string;
}

/** The place counts the dashboard service works out */
export interface DashboardPlaces {
  booked_places?: number;
  option_places?: number;
  canceled_places?: number;
  additional_articles?: AdditionalArticle[];
}

/** AMG's dashboard report of an offer, as the dashboard service gives it. (juicebar.offers.amgdashboard) */
export interface DashboardReport {
  report: {
    bookings?: DashboardBooking[];
    additional_articles?: AdditionalArticle[];
    chart_data?: DashboardPlaces;
    updated?: string | Date;
  };
  project_ids?: Array<string | number>;
  event_codes?: string[];
  total_stock?: number;
  waiting_list_count?: number;
}

/** What a filter by state answers: the bookings and articles listed, and the counts and stock of the project and event code */
export interface DashboardFilterResult {
  bookings?: DashboardBooking[];
  additional_articles?: AdditionalArticle[];
  chart_data?: DashboardPlaces;
  total_stock?: number;
}

/** The state the bookings are narrowed to */
export type DashboardState = 'all' | 'booked' | 'optional' | 'cancelled';
