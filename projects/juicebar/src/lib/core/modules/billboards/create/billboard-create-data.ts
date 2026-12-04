import {BillboardCreateData} from '../billboards.types';

/** The organisation a billboard is created for where the staff member has none, as the old page had it */
export const FALLBACK_ORGANISATION = '5bcedfd587cfe0115c5df959';

/**
 * What the create page sends: the title and its slug under the admin's language, the staff member's organisation (or
 * the fallback) and the Home header part
 */
export function billboardCreateData(title: string, slug: string, language: string, organisationId: string | null | undefined): BillboardCreateData {
  return {
    title: {[language]: title},
    entity_id: organisationId || FALLBACK_ORGANISATION,
    slug: {[language]: slug},
    attributes: {headerComponents: [{name: 'home', label: {'en_GB': 'Home', 'de_DE': 'Home'}}]},
  };
}
