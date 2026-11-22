import {makeEnvironmentProviders} from '@angular/core';
import {COMMERCE_CUSTOMIZATION, CommerceCustomization, JuicebarFeature} from '../../../config/base-app.config';
import {CommerceTranslationPipe} from './i18n/commerce.translation';
import {buildCommerceRoute} from './commerce.route';

/**
 * The commerce module (the old juicebox `commerce`: the shop's orders), with a sidebar entry for `commerces:role`.
 * Where the project also has the customers module, an opened customer gets the Purchases tab, for staff with
 * `commerces:role#update`, in the place the old juicebox gave it.
 */
export function provideCommerce(customization?: CommerceCustomization): JuicebarFeature {
  return {
    routes: buildCommerceRoute(customization?.componentOverrides),
    providers: makeEnvironmentProviders([
      CommerceTranslationPipe,
      ...(customization?.providers ?? []),
      {provide: COMMERCE_CUSTOMIZATION, useValue: customization ?? {}},
    ]),
    tabs: [{
      page: ['entities', 'details/:id'],
      path: 'purchases',
      loadComponent: () => import('./purchases/customer-purchases.component').then(m => m.CustomerPurchasesComponent),
      label: 'purchases',
      permission: 'commerces:role#update',
    }],
  };
}
