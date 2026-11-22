/** Texts kept per language, as the backend stores them; an older record may hold one text */
export type Texts = Record<string, string> | string;

/** An order's billing or shipping address */
export interface OrderAddress {
  street?: string;
  city?: string;
  country?: string;
  postcode?: string;
}

/** Where an order stands in its workflow, and the states it went through */
export interface OrderWorkflow {
  workflow?: string;
  state?: string;
  history?: StateLogEntry[];
}

/** One move of an order to a state, and whether it worked */
export interface StateLogEntry {
  timestamp?: string | number;
  state?: string;
  result?: {success?: boolean};
  error?: string;
}

/** An order's payment, as far as the admin reads it: the provider's record is kept as it returned it */
export interface OrderPayment {
  method?: string;
  wallet_type?: string;
  payment_method_types?: string[];
  authorisation?: {
    payment_method_types?: string[];
    charges?: {data?: Array<{payment_method_details?: {card?: {wallet?: {type?: string}}}}>};
  };
}

/** The article as the order screens read it */
export interface Article {
  _id: string;
  name?: Texts;
  title?: Texts;
  shortDescription?: Texts;
  type?: string;
  archived?: boolean;
  stocks?: Array<{quantity?: number; attributes?: {asset?: string} & Record<string, unknown>}>;
  prices?: Array<{net?: number; vat?: string}>;
  attributes?: {personalisation?: unknown; sold_out?: boolean; assetRules?: {value?: AssetRuleValue}} & Record<string, unknown>;
  availability?: {range?: {from?: string | number | Date; till?: string | number | Date}};
}

/** A person given for one unit of a personalised article */
export interface Person {
  firstname: string;
  lastname: string;
  email: string;
  phone: string;
}

/** One line of an order */
export interface OrderItem {
  _id: string;
  article_id: string;
  /** The article as it was when the item was added */
  _article?: Article;
  quantity: number;
  volume?: Record<string, unknown>;
  attributes?: {
    offerId?: string;
    personalisation?: Person[] | Person;
    delivery?: string;
    date?: {from?: string; till?: string};
    /** The ledger assets issued for the item, one per unit */
    assets?: string[];
  } & Record<string, unknown>;
  grossValue?: number;
  grossValueWithoutDiscount?: number;
  grossSummary?: number;
  netValue?: number;
  netSummary?: number;
  discount?: {value?: number; percentage?: number; priceType?: string};
}

/** The customer copied onto an order */
export interface OrderCustomer {
  firstname?: string;
  lastname?: string;
  email?: string;
}

/** One order of the shop (the backend calls it a commerce) */
export interface Order {
  _id: string;
  number?: string;
  customer_id?: string;
  customer?: OrderCustomer;
  _customer?: OrderCustomer;
  items: OrderItem[];
  totals?: {grossValue?: number; netValue?: number; discount?: number};
  workflow?: OrderWorkflow;
  remaining_workflow?: OrderWorkflow;
  payment?: OrderPayment;
  /** The attribute fields' values under their names, and the order's own: invoiceNumber, platform, user, fees … */
  attributes?: Record<string, unknown>;
  billingAddress?: OrderAddress;
  shippingAddress?: OrderAddress;
  locked?: boolean;
  organisation_id?: string;
  created?: string;
  updated?: string;
}

/** A page of the listing: its orders, and how many there are in all */
export interface OrderPage {
  items: Order[];
  count: number;
}

/** A listing filter's term, as the old listing sent it */
export interface OrderSearchTerm {
  property: string;
  term: string;
  fullText: boolean;
  language: string | false;
  type?: string;
  languages?: string[] | null;
}

export interface OrderSort {
  prop: string;
  dir: 'asc' | 'desc';
}

/** The listing's own filters, as the backend reads them */
export interface OrderFilters {
  workflow?: string | null;
  state?: string;
  exclude?: string[];
  payment_method?: string | null;
  hide_checkout_v2?: boolean;
}

export interface OrderFetchOptions {
  sort?: OrderSort;
  filter?: OrderSearchTerm[];
  filters?: OrderFilters;
}

/** A workflow configuration (`workflows:workflow`, `workflows:marketplace` or `workflow`) */
export interface WorkflowDefinition {
  key: string;
  options?: {states?: Array<{state: string}>};
}

/** An attribute field of the orders: a `juicecommerce:commerce:attribute` configuration */
export interface OrderAttributeField {
  key: string;
  name: string;
  label?: string;
  property?: string;
  datatype: 'text' | 'number' | 'date' | 'dropdown' | string;
  values?: string[];
  required?: boolean;
}

/** What the "Add attribute" dialog sends */
export interface NewAttributeField {
  name: string;
  label: string;
  datatype: string;
  values: string;
  /** Empty where the switch was never touched, as the old dialog sent it */
  required: boolean | '';
}

/** An offer of the shop */
export interface Offer {
  _id: string;
  name?: Texts;
}

/** A slot rule's value on a ticket asset */
export interface AssetRuleValue {
  startDay?: number;
  time_validation?: number;
  /** Texts such as `#D2F1200T1300`: weekday 2, from 12:00 to 13:00 */
  rules?: string[];
}

/** The ledger asset an article's units are issued from, as far as the add-item dialog reads it */
export interface LedgerAsset {
  id: string;
  type?: string;
  strategy?: {key?: string; params?: {calendar?: string; seating?: string} & Record<string, unknown>};
  content?: {
    min_price?: {value?: number};
    max_price?: {value?: number};
    slot?: {value?: {startDay?: number}};
  } & Record<string, unknown>;
  pattern?: Array<{type?: string; value?: AssetRuleValue}>;
}

/** A calendar's open period and the hours of each weekday */
export interface Calendar {
  enabled?: {from?: string; to?: string};
  availability?: Record<string, unknown[]>;
}

/** One time slot of a calendar ticket's day, as the backend answers its availability */
export interface AvailabilitySlot {
  volume?: Array<{start?: string; end?: string}>;
  quantity?: number;
  quantityInSlot?: number;
  lowestQuantity?: number;
}

/** A ticket asset's availability: a calendar ticket's slots of a day, or a seated ticket's free seats */
export type TicketAvailability = AvailabilitySlot[] | {volume?: string[]};

/** One free time slot of a day */
export interface TimeSlot {
  start: Date;
  end: Date;
  quantity: number;
}

/**
 * What the asset picker chose, as the old pickers emitted it: a voucher's price with its bounds, a calendar ticket's
 * slot and free quantity, a group ticket's persons, or seats.
 */
export interface AssetChoice {
  price?: number;
  min_price?: number;
  max_price?: number;
  selectedTime?: TimeSlot | null;
  slotQuantity?: number;
  assetRules?: {value?: AssetRuleValue} | null;
  startDate?: {year: number; month: number; day: number};
  personAmount?: number;
  seats?: string[];
}
