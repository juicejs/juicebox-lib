import {Routes} from '@angular/router';
import {ComponentOverride} from '../../../config/base-app.config';
import {applyComponentOverrides} from '../../../config/route-customization';

/** /main/assets: the old juicebox's empty Assets page (a project may put its own page there with componentOverrides) */
export function buildAssetsRoute(overrides?: ComponentOverride[]): Routes {
  return applyComponentOverrides([{
    path: 'assets',
    children: [
      {
        path: '',
        loadComponent: () => import('./assets-page.component').then(m => m.AssetsPageComponent),
      },
    ],
  }], overrides);
}
