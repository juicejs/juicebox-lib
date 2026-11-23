import {makeEnvironmentProviders} from '@angular/core';
import {DASHBOARD_CUSTOMIZATION, DashboardCustomization, JuicebarFeature} from '../../../config/base-app.config';
import {DashboardTranslationPipe} from './i18n/dashboard.translation';
import {buildDashboardRoute} from './dashboard.route';

/**
 * The dashboard (the old juicebox `dashboard`), with a sidebar entry for `dashboards:role`: the widgets the project's
 * modules add with `DashboardService.addWidget`.
 */
export function provideDashboard(customization?: DashboardCustomization): JuicebarFeature {
  return {
    routes: buildDashboardRoute(customization?.componentOverrides),
    providers: makeEnvironmentProviders([
      DashboardTranslationPipe,
      ...(customization?.providers ?? []),
      {provide: DASHBOARD_CUSTOMIZATION, useValue: customization ?? {}},
    ]),
  };
}
