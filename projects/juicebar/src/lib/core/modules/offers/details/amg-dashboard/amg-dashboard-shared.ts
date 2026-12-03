import {formatDate} from '@angular/common';
import {OFFERS_URL} from '../../offers-shared';
import {Offer} from '../../offers.types';
import {DashboardBooking, DashboardGuest} from './amg-dashboard.types';

/** The colour an icon of the AMG pages takes, as the old pages coloured it; `plain` keeps the text's colour */
export type AmgIconTone = 'blue' | 'navy' | 'orange' | 'orangered' | 'amber' | 'green' | 'purple' | 'red' | 'plain';

/** A state shown as an icon */
export interface AmgStateIcon {
  icon: string;
  tone: AmgIconTone;
}

/** The icon of a booking's `icon`, as the old dashboard drew it; any other shows none */
export const BOOKING_ICONS: Readonly<Record<string, AmgStateIcon>> = {
  booked_blue: {icon: 'calendar_add_on', tone: 'blue'},
  booked_orange: {icon: 'check_box', tone: 'orange'},
  booked_hour_glass: {icon: 'hourglass_bottom', tone: 'plain'},
  booked_triangle: {icon: 'warning', tone: 'plain'},
  booked_green: {icon: 'check_box', tone: 'green'},
  booked_purple: {icon: 'check_box', tone: 'purple'},
  optional: {icon: 'help', tone: 'purple'},
  cancelled: {icon: 'disabled_by_default', tone: 'red'},
  no_circle: {icon: 'undo', tone: 'plain'},
};

/** The icon of a booked service's status: added, or cancelled and deleted; any other shows none */
export const SERVICE_ICONS: Readonly<Record<string, AmgStateIcon>> = {
  added: {icon: 'calendar_add_on', tone: 'blue'},
  cancelled: {icon: 'disabled_by_default', tone: 'red'},
  deleted: {icon: 'disabled_by_default', tone: 'red'},
};

/** The rows the AMG pages list on a page, as the old pagers meant to */
export const AMG_PAGE_SIZE = 10;

/**
 * A date as the old pages' date pipe wrote it, in the pattern given; nothing for none. A value that is no date shows
 * as it is stored, where the old pipe broke the page.
 */
export function formatAmgDate(value: string | Date | null | undefined, pattern: string): string {
  if (value === null || value === undefined || value === '') return '';
  try {
    return formatDate(value, pattern, 'en-US');
  } catch {
    return String(value);
  }
}

/** The customer's first and last names, those the booking has; nothing where it has neither */
export function customerName(booking: DashboardBooking): string {
  return [booking.customer?.firstname, booking.customer?.lastname].filter(name => !!name).join(' ');
}

/** The rows of the given page (1-based) */
export function pageOf<T>(rows: T[], page: number, pageSize = AMG_PAGE_SIZE): T[] {
  return rows.slice((page - 1) * pageSize, page * pageSize);
}

/** A guest's cells: "Participant Internal" for an internal participant, else the role, else an empty cell */
export function guestRole(guest: DashboardGuest, internalParticipant: string): string {
  if (guest.internal_participant) return internalParticipant;
  return guest.role ?? '';
}

/** The breadcrumb of an AMG page: "Offer", leading back to the listing, and the offer's name in the admin's language */
export function amgCrumb(offer: Offer | null, language: string, location: string): {location: string; subject: string; link: string} {
  const name = offer?.name;
  const subject = !name ? '' : typeof name === 'object' ? name[language] ?? '' : String(name);
  return {location, subject, link: OFFERS_URL};
}

/** The offer as the backend answered it; null where it could not be read */
export function offerOrNull(answer: Offer | null | false | undefined): Offer | null {
  return answer && answer._id ? answer : null;
}
