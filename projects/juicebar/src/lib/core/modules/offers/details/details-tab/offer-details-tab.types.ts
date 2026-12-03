/** One venue of the backend's `venues` service, offered under "Select venue". (juicebar.offers.details) */
export interface Venue {
  _id: string;
  /** One text per language code, such as `en_GB` or `de_DE` */
  name?: Record<string, string>;
}
