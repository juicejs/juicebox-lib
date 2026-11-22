import {makeEnvironmentProviders} from '@angular/core';
import {ASSETS_CUSTOMIZATION, AssetsCustomization, JuicebarFeature} from '../../../config/base-app.config';
import {AssetsTranslationPipe} from './i18n/assets.translation';
import {buildAssetsRoute} from './assets.route';

/**
 * The old juicebox's Assets entry, for `assets:role`: a page that shows nothing but the breadcrumb, as it has since
 * 2022. The asset parts other modules show come with those modules.
 */
export function provideAssets(customization?: AssetsCustomization): JuicebarFeature {
  return {
    routes: buildAssetsRoute(customization?.componentOverrides),
    providers: makeEnvironmentProviders([
      AssetsTranslationPipe,
      ...(customization?.providers ?? []),
      {provide: ASSETS_CUSTOMIZATION, useValue: customization ?? {}},
    ]),
  };
}
