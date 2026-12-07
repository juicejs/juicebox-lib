import {makeEnvironmentProviders} from '@angular/core';
import {CALENDAR_CUSTOMIZATION, CalendarCustomization, JuicebarFeature} from '../../../config/base-app.config';
import {CalendarTranslationPipe} from './i18n/calendar.translation';
import {buildCalendarRoute} from './calendar.route';

/** The calendar module, with a sidebar entry for `calendars:role` */
export function provideCalendar(customization?: CalendarCustomization): JuicebarFeature {
  return {
    routes: buildCalendarRoute(customization?.componentOverrides),
    providers: makeEnvironmentProviders([
      CalendarTranslationPipe,
      ...(customization?.providers ?? []),
      {provide: CALENDAR_CUSTOMIZATION, useValue: customization ?? {}},
    ]),
  };
}
