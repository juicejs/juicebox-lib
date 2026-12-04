/** Text kept per language code, such as `en_GB` or `de_DE` */
export type LanguageTexts = Record<string, string>;

/** A billboard's contact, kept in its `attributes.contact` */
export interface BillboardContact {
  name?: string;
  vatid?: string;
  phone?: string;
  email?: string;
  firstname?: string;
  lastname?: string;
  street?: string;
  postcode?: string;
  city?: string;
  country?: string;
  /** The ids of the billboard's regions (locations of type `region`) */
  location?: string[] | string;
  fax?: string;
}

/** One time of a weekday the billboard is open; `size` and `volume` are kept as read */
export interface BillboardOpeningTime {
  from: string;
  to: string;
  size?: unknown;
  volume?: unknown;
}

/** One header part of a billboard, kept in its `attributes.headerComponents` */
export interface BillboardHeaderComponent {
  name: string;
  label?: LanguageTexts;
  selected?: boolean;
  /** `Articles`, `Offers` or `Categories`; the Home part's is a link, `{label: 'Home', link: '/home'}` */
  type?: string | {label: string; link: string};
  category?: string;
}

/** What a billboard keeps in its `attributes`, as the old admin read and wrote it */
export interface BillboardAttributes {
  contact?: BillboardContact;
  coordinates?: unknown;
  password?: string;
  previewLink?: string;
  aboutUs?: LanguageTexts;
  imprint?: LanguageTexts;
  refunds?: LanguageTexts;
  terms?: LanguageTexts;
  /** The opening times per weekday */
  openingTimes?: Record<string, BillboardOpeningTime[]> | string;
  additionalTimesText?: LanguageTexts;
  headerComponents?: BillboardHeaderComponent[];
  [key: string]: unknown;
}

/** One billboard, with the fields the old admin read and sent */
export interface Billboard {
  _id: string;
  title?: LanguageTexts;
  slug?: LanguageTexts;
  attributes?: BillboardAttributes;
  /** The ids of the articles the billboard groups */
  articles?: string[];
  /** The ids of the offers the billboard groups, in their order */
  offers?: string[];
  categories?: string[];
  media?: unknown[];
  selected?: boolean;
  show_title?: boolean;
  public?: boolean;
  preview?: boolean;
}

/** The listing's sort */
export interface BillboardSort {
  prop: string;
  dir: 'asc' | 'desc';
}

/** What the listing sends with a page */
export interface BillboardListOptions {
  sort?: BillboardSort;
}

/** A page of the listing, as the service answers it */
export interface BillboardsPage {
  success?: boolean;
  billboards?: Billboard[];
  count?: number;
}

/** What the create page sends */
export interface BillboardCreateAttributes {
  headerComponents: BillboardHeaderComponent[];
}

export interface BillboardCreateData {
  title: LanguageTexts;
  slug: LanguageTexts;
  entity_id?: string;
  attributes: BillboardCreateAttributes;
}
