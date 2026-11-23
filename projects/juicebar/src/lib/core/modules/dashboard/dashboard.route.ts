import {Routes} from '@angular/router';
import {ComponentOverride} from '../../../config/base-app.config';
import {applyComponentOverrides} from '../../../config/route-customization';

/** /main/dashboard: the widgets the project's modules add */
export function buildDashboardRoute(overrides?: ComponentOverride[]): Routes {
  return applyComponentOverrides([{
    path: 'dashboard',
    children: [
      {
        path: '',
        loadComponent: () => import('./dashboard-page.component').then(m => m.DashboardPageComponent),
      },
    ],
  }], overrides);
}
