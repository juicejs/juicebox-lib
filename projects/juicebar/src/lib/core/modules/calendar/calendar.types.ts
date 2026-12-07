/** One time of a weekday in a calendar's schedule; `from` and `to` are written as `HH:mm` */
export interface CalendarTime {
  from: string;
  to: string;
  size?: number | null;
  volume?: number | null;
}

/** The keys of a calendar's weekdays, Monday first, as the schedule lists them */
export const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
export type Weekday = typeof WEEKDAYS[number];

/** One exception of a calendar: a date with its times (`HH:mm`) and a description */
export interface CalendarException {
  date: string | Date;
  time?: {from?: string; to?: string};
  description?: string | null;
}

/** One calendar, with the fields the admin reads, shows or sends */
export interface Calendar {
  _id: string;
  name?: string;
  zone?: string;
  slotSize?: number | null;
  slotVolume?: number | null;
  validBefore?: number | null;
  /** The first (`from`) and the last (`to`) day the calendar is enabled */
  enabled?: {from?: string | Date | null; to?: string | Date | null};
  /** The times per weekday */
  availability?: Partial<Record<Weekday, CalendarTime[]>>;
  exceptions?: CalendarException[];
  [key: string]: unknown;
}

/** What `update` sends: the calendar's id and what changes */
export interface CalendarUpdate {
  _id: string;
  [key: string]: unknown;
}

/** A page of the listing: its calendars, and how many there are in all */
export interface CalendarPage {
  items: Calendar[];
  count: number;
}

/** The customer a booking was read with */
export interface BookingCustomer {
  firstname?: string;
  lastname?: string;
  [key: string]: unknown;
}

/** One booking in a calendar, with the fields the admin reads and shows */
export interface Booking {
  _id: string;
  title?: string;
  start?: string | Date;
  end?: string | Date;
  description?: string;
  /** The id of the customer who booked */
  entity_id?: string;
  customer?: BookingCustomer[];
  [key: string]: unknown;
}

/** The first and the last day a calendar is enabled, as the Options tab sends them: each midnight UTC of the day marked */
export interface CalendarEnabledPeriod {
  from?: Date;
  to?: Date;
}

/** What the Bookings tab's customer filter searches for: `customer`, in full text, in no language */
export interface BookingFilterTerm {
  property: string;
  term: string;
  fullText: boolean;
  language: boolean;
  languages: string[] | null;
}

/** The options the Bookings tab sends with the page and the page size; `filter` once text was typed in the filter */
export interface BookingListOptions {
  filter?: BookingFilterTerm[];
}

/** What a read of bookings sends: a period (View tab) or the list's filter (Bookings tab) */
export interface BookingsQuery extends BookingListOptions {
  from?: Date;
  to?: Date;
}

/** A page of a calendar's bookings */
export interface BookingsPage {
  items: Booking[];
  count: number;
}

/**
 * The months the View tab reads the bookings of: `from` is the first day of the first month shown at 00:00, `to` the
 * last day of the last month shown at 00:00 (not its end), both in the browser's time zone.
 */
export interface BookingPeriod {
  from: Date;
  to: Date;
}

/**
 * What the booking dialog is given, by the View tab or by a project module: a booking's title, its start and its end as
 * moments, its description and its customer's id. `description` and `entity_id` are left empty where it has none.
 */
export interface BookingDialogData {
  title?: string | null;
  start: Date;
  end: Date;
  description?: string | null;
  entity_id?: string | null;
}
