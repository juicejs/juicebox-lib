import {OfferCreateAttributes, OfferCreateData} from '../offers.types';

/** What the create page's fields hold when "Create" sends the offer */
export interface OfferCreateFields {
  name: string;
  shortDescription: string;
  type: string | null;
  categories: string[] | null;
  street: string | null;
  postcode: string | null;
  city: string;
  country: string | null;
  /** The regions chosen; null where none was ever chosen */
  location: string[] | null;
  password: string;
}

/** The switches; one never touched is not sent */
export interface OfferCreateSwitches {
  archived?: boolean;
  public?: boolean;
  preview?: boolean;
}

/**
 * What "Create" sends: the name, short description, slug and city under the admin's language, the dates, the switches
 * touched, the address with the country's code, the regions, password and coordinates as attributes (each an empty text
 * where there is none), the type and the categories
 */
export function offerCreateData(fields: OfferCreateFields, switches: OfferCreateSwitches, dates: {startDate: Date | null, endDate: Date | null},
                                coordinates: unknown, language: string, slugify: (text: string) => string): OfferCreateData {
  const attributes = {
    location: fields.location ?? '',
    password: fields.password ?? '',
    coordinates,
  } as OfferCreateAttributes;
  return {
    name: {[language]: fields.name},
    slug: {[language]: slugify(fields.name)},
    shortDescription: {[language]: fields.shortDescription ?? ''},
    startDate: dates.startDate,
    endDate: dates.endDate,
    public: switches.public,
    preview: switches.preview,
    location: {
      street: fields.street ?? undefined,
      postcode: fields.postcode ?? undefined,
      city: {[language]: fields.city ?? ''},
      country: fields.country ?? undefined,
    },
    attributes,
    archived: switches.archived,
    type: (fields.type ?? undefined) as OfferCreateData['type'],
    categories: fields.categories ?? undefined,
  };
}
