import {inject, Injectable} from '@angular/core';
import {Juice} from '../../shared/services/juice.service';
import {Result} from '../../shared/types/Result';
import {BookingsPage, BookingsQuery, Calendar, CalendarPage, CalendarUpdate} from './calendar.types';

/** The backend service the module talks to */
const SERVICE = 'calendar';

/**
 * Every call of the old admin's `CalendarService`, with its method names, so project modules (such as a booking
 * schedule) that used it keep working. Other projects share the backends: keep the service, the method names, the
 * argument order and the payloads exactly as the old admin sent them.
 */
@Injectable({providedIn: 'root'})
export class CalendarService {
  private readonly juice = inject(Juice);

  /** Creates a calendar with its name and time zone */
  create(name: string, zone: string | null): Promise<Result<Calendar>> {
    return this.juice.request(SERVICE, 'create', [name, zone]);
  }

  /** The calendar with the id */
  get(calendarId: string): Promise<Result<Calendar>> {
    return this.juice.request(SERVICE, 'get', [calendarId]);
  }

  /** The booking with the id */
  getBooking(bookingId: string): Promise<Result> {
    return this.juice.request(SERVICE, 'getBooking', [bookingId]);
  }

  /** Changes a calendar: the object carries its `_id` and what the screen changes (fields, a time, an exception) */
  update(calendar: CalendarUpdate): Promise<Result> {
    return this.juice.request(SERVICE, 'update', [calendar]);
  }

  delete(calendarId: string): Promise<Result> {
    return this.juice.request(SERVICE, 'delete', [calendarId]);
  }

  /** Takes a booking out of the calendar */
  removeBooking(calendarId: string, bookingId: string): Promise<Result> {
    return this.juice.request(SERVICE, 'removeBookingFromCalendar', [calendarId, bookingId]);
  }

  /** A page of calendars; `page` starts at 0 */
  fetch(page: number, pageSize: number, options: Record<string, unknown> = {}): Promise<Result<CalendarPage>> {
    return this.juice.request(SERVICE, 'fetch', [page, pageSize, options]);
  }

  /** A page of the calendar's bookings; `page` starts at 0 */
  fetchBookings(calendarId: string, page: number, pageSize: number, options: BookingsQuery = {}): Promise<Result<BookingsPage>> {
    return this.juice.request(SERVICE, 'fetchBookings', [calendarId, page, pageSize, options]);
  }

  /** The calendar's free slots on a date */
  getAvailability(calendarId: string, date: unknown): Promise<Result> {
    return this.juice.request(SERVICE, 'getAvailability', [calendarId, date]);
  }
}
