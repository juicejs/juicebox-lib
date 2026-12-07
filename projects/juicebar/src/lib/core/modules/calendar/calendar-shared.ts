import {ActivatedRoute} from '@angular/router';
import {JuiceboxService} from '../../shared/services/Juicebox.service';
import {CalendarTranslationPipe} from './i18n/calendar.translation';

/** The module's address: the listing */
export const CALENDAR_URL = '/main/calendar';

/**
 * The opened calendar's id: the `:id` of a tab's parent route, so a project module can place a tab under a page of its
 * own whose address holds the calendar's id
 */
export function calendarIdOf(route: ActivatedRoute): string | null {
  return route.parent?.snapshot.paramMap.get('id') ?? null;
}

/**
 * The breadcrumb a tab sets once it has read the calendar: "Calendar", leading back to the listing, and the calendar's
 * name, as the lib's other records have theirs (the old tabs set "Calendar (<name>)"; changed on the owner's ruling of
 * 2026-12-04)
 */
export function setCalendarCrumb(juicebox: JuiceboxService, i18n: CalendarTranslationPipe, name: string | undefined): void {
  juicebox.navigationEvent({location: String(i18n.transform('calendar')), subject: name ?? '', link: CALENDAR_URL});
}

/** The calendar's name as the page's header over its tabs; none where it cannot be read */
export function setCalendarPageHeader(juicebox: JuiceboxService, calendar: {_id?: string; name?: string} | null): void {
  juicebox.setPageHeader(calendar?._id ? {scope: `${CALENDAR_URL}/details/${calendar._id}`, title: calendar.name ?? ''} : null);
}
