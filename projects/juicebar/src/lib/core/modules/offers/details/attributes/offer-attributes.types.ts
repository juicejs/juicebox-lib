/** One attribute field the project keeps for its offers: a configuration of the schema `juicecommerce:offer:attribute`. (juicebar.offers.attributes) */
export interface OfferAttributeField {
  key: string;
  /** One text, or one text per language code */
  name: string | Record<string, string>;
  /** The key the value is kept under in the offer's `attributes` */
  property: string;
  /** `checkbox`, `text`, `number`, `date`, `time`, `dropdown` or `html`; any other shows no input */
  datatype?: string;
  /** The value is kept with one text per language code */
  internationalization?: boolean;
  /** The choices of a `dropdown` field */
  items?: string[];
}
