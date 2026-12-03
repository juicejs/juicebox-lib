import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../shared/services/juice.service';
import {ArticleAvailability} from '../../articles/articles.types';
import {BookingCalendar, CalendarException, CalendarTime} from '../offers.types';

/** The backend service the calls go to */
const SERVICE = 'juicecommerce:offers';

/** A booking calendar as `getCalendar` answers it; the backend keeps its id as `_id` */
export type StoredCalendar = BookingCalendar & {_id?: string};

/** What `updateCalendar` takes: the slots, a weekday's new time (in place of `time`), an exception to add or to remove */
export interface CalendarChange {
  slotSize?: unknown;
  slotVolume?: unknown;
  weekday?: string;
  newTime?: CalendarTime;
  time?: CalendarTime;
  exception?: CalendarException;
  exceptionToDelete?: CalendarException;
}

/**
 * The `juicecommerce:offers` calls the old "Edit article" tabs made straight through the juice service, with the same
 * names and arguments. The offers service has only the HTTP routes for a calendar and an availability, which answer
 * differently, so the tabs call the service here.
 */
@Injectable({providedIn: 'root'})
export class OfferArticleCallsService {
  private readonly juice = inject(Juice);

  /** The booking calendar; `{success: false}` where there is none with the id */
  getCalendar(calendarId: string): Promise<{success: boolean, calendar?: StoredCalendar}> {
    return this.juice.request(SERVICE, 'getCalendar', [calendarId]);
  }

  updateCalendar(calendarId: string, params: CalendarChange): Promise<{success: boolean}> {
    return this.juice.request(SERVICE, 'updateCalendar', [calendarId, params]);
  }

  /** Sets the article's range and date availability to the ends sent, clearing each end sent empty */
  postAvailability(articleId: string, availability: ArticleAvailability): Promise<{success: boolean, error?: string}> {
    return this.juice.request(SERVICE, 'postAvailability', [articleId, availability]);
  }
}
