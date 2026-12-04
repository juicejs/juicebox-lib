import {makeEnvironmentProviders} from '@angular/core';
import {BILLBOARDS_CUSTOMIZATION, BillboardsCustomization, JuicebarFeature} from '../../../config/base-app.config';
import {BillboardsTranslationPipe} from './i18n/billboards.translation';
import {buildBillboardsRoute} from './billboards.route';

/** The Billboards module, with a sidebar entry for `billboards:role` */
export function provideBillboards(customization?: BillboardsCustomization): JuicebarFeature {
  return {
    routes: buildBillboardsRoute(customization?.componentOverrides),
    providers: makeEnvironmentProviders([
      BillboardsTranslationPipe,
      ...(customization?.providers ?? []),
      {provide: BILLBOARDS_CUSTOMIZATION, useValue: customization ?? {}},
    ]),
  };
}
