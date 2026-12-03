import {OFFERS_URL} from '../../offers-shared';
import {Offer} from '../../offers.types';

/** The breadcrumb of an offer's tab: "Offer", leading back to the listing, and the offer's name in the admin's language */
export function offerCrumb(offer: Offer | null, language: string, location: string): {location: string; subject: string; link: string} {
  const name = offer?.name;
  const subject = typeof name === 'string' ? name : name ? name[language] ?? '' : '';
  return {location, subject, link: OFFERS_URL};
}

/** The offer as the backend answered it; null where it could not be read */
export function readOffer(answer: Offer | null | false | undefined): Offer | null {
  return answer && answer._id ? answer : null;
}
