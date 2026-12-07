import {formatDate} from '@angular/common';
import {Booking} from '../../calendar.types';
import {BookingFilterTerm} from '../../calendar.types';
import {BookingRow} from './calendar-bookings.types';

/** The format of a booking's start and end, in the browser's time zone */
const DATE_FORMAT = 'dd.MM.yy HH:mm';

/** A start or an end as the old list showed it; empty where there is none */
export function bookingTime(value: string | Date | undefined): string {
  if (value === undefined || value === null || value === '') return '';
  const date = new Date(value);
  return isNaN(date.getTime()) ? '' : formatDate(date, DATE_FORMAT, 'en-US');
}

/** The first and the last name of the booking's first customer, a space between them; a name it lacks is left out */
export function customerName(booking: Booking): string {
  const customer = booking.customer?.[0];
  return customer ? [customer.firstname, customer.lastname].filter(Boolean).join(' ') : '';
}

export function bookingRow(booking: Booking): BookingRow {
  return {
    _id: booking._id,
    title: booking.title ?? '',
    start: bookingTime(booking.start),
    end: bookingTime(booking.end),
    customer: customerName(booking),
  };
}

/** The customer filter's one term for the text typed */
export function customerTerm(term: string): BookingFilterTerm {
  return {property: 'customer', term, fullText: true, language: false, languages: null};
}
