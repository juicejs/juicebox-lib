import {Routes} from '@angular/router';
import {ComponentOverride} from '../../../config/base-app.config';
import {applyComponentOverrides} from '../../../config/route-customization';
import {unsavedChangesGuard} from '../../shared/guards/unsaved-changes.guard';

/**
 * The old juicebox's billboard routes (`main/billboards/...`), so links to them keep working: the listing, the create
 * page, and a billboard with its tabs beside the compact listing (the split view). The Header and Opening times pages
 * have addresses and no tab.
 */
export function buildBillboardsRoute(overrides?: ComponentOverride[]): Routes {
  return applyComponentOverrides([{
    path: 'billboards',
    children: [
      {
        path: '',
        loadComponent: () => import('./listing/billboards-listing.component').then(m => m.BillboardsListingComponent),
        // The compact list next to an open billboard
        data: {listingPane: true},
      },
      {
        path: 'billboard-wizard',
        loadComponent: () => import('./create/billboard-create.component').then(m => m.BillboardCreateComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'details/:id',
        data: {splitView: true},
        loadComponent: () => import('./details/billboard-details.component').then(m => m.BillboardDetailsComponent),
        children: [
          {path: '', redirectTo: 'details-billboards', pathMatch: 'full'},
          {
            path: 'details-billboards',
            loadComponent: () => import('./details/details-tab/billboard-details-tab.component').then(m => m.BillboardDetailsTabComponent),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: 'content-billboards',
            loadComponent: () => import('./details/content/billboard-content.component').then(m => m.BillboardContentComponent),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: 'articles-billboards',
            loadComponent: () => import('./details/articles/billboard-articles.component').then(m => m.BillboardArticlesComponent),
          },
          {
            path: 'events-billboards',
            loadComponent: () => import('./details/events/billboard-events.component').then(m => m.BillboardEventsComponent),
          },
          {
            path: 'media-billboards',
            loadComponent: () => import('./details/media/billboard-media.component').then(m => m.BillboardMediaComponent),
          },
          {
            path: 'header-billboards',
            loadComponent: () => import('./details/header/billboard-header.component').then(m => m.BillboardHeaderComponent),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: 'opening-times-billboards',
            loadComponent: () => import('./details/opening-times/billboard-opening-times.component').then(m => m.BillboardOpeningTimesComponent),
          },
        ],
      },
    ],
  }], overrides);
}
