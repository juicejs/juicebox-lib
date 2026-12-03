import {makeEnvironmentProviders} from '@angular/core';
import {OFFERS_CUSTOMIZATION, OffersCustomization, JuicebarFeature} from '../../../config/base-app.config';
import {OffersTranslationPipe} from './i18n/offers.translation';
import {buildOffersRoute} from './offers.route';

/** The Offers module, with a sidebar entry for `offers:role` */
export function provideOffers(customization?: OffersCustomization): JuicebarFeature {
  return {
    routes: buildOffersRoute(customization?.componentOverrides),
    providers: makeEnvironmentProviders([
      OffersTranslationPipe,
      ...(customization?.providers ?? []),
      {provide: OFFERS_CUSTOMIZATION, useValue: customization ?? {}},
    ]),
  };
}
