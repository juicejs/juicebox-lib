import {Routes} from '@angular/router';
import {ComponentOverride} from '../../../config/base-app.config';
import {applyComponentOverrides} from '../../../config/route-customization';
import {CalendarExceptionsComponent} from './details/exceptions/calendar-exceptions.component';
import {CalendarScheduleComponent} from './details/schedule/calendar-schedule.component';

/**
 * The old juicebox's calendar routes (`main/calendar/...`), so links to them keep working: the listing, and a calendar
 * with its tabs beside the compact listing (the split view), opening on Options. No screen asks before leaving, as in
 * the old admin.
 */
export function buildCalendarRoute(overrides?: ComponentOverride[]): Routes {
  return applyComponentOverrides([{
    path: 'calendar',
    children: [
      {
        path: '',
        loadComponent: () => import('./listing/calendar-listing.component').then(m => m.CalendarListingComponent),
        // The compact list next to an open calendar
        data: {listingPane: true},
      },
      {
        path: 'details/:id',
        data: {splitView: true},
        loadComponent: () => import('./details/calendar-details.component').then(m => m.CalendarDetailsComponent),
        children: [
          {path: '', redirectTo: 'update', pathMatch: 'full'},
          {
            path: 'calendar',
            loadComponent: () => import('./details/view/calendar-view.component').then(m => m.CalendarViewComponent),
          },
          {
            path: 'update',
            loadComponent: () => import('./details/options/calendar-options.component').then(m => m.CalendarOptionsComponent),
          },
          {
            path: 'bookings',
            loadComponent: () => import('./details/bookings/calendar-bookings.component').then(m => m.CalendarBookingsComponent),
          },
          // Loaded with the module: project modules use these two tabs too, through the public API
          {path: 'schedule', component: CalendarScheduleComponent},
          {path: 'exceptions', component: CalendarExceptionsComponent},
        ],
      },
    ],
  }], overrides);
}
