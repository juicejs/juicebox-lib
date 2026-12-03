import {Routes} from '@angular/router';
import {ComponentOverride} from '../../../config/base-app.config';
import {applyComponentOverrides} from '../../../config/route-customization';
import {unsavedChangesGuard} from '../../shared/guards/unsaved-changes.guard';

/**
 * The old juicebox's offer routes (`main/offers/...`), so links to them keep working: the listing, the create page,
 * and an offer with its tabs beside the compact listing (the split view). AMG's deals page has an address and no tab.
 */
export function buildOffersRoute(overrides?: ComponentOverride[]): Routes {
  return applyComponentOverrides([{
    path: 'offers',
    children: [
      {
        path: '',
        loadComponent: () => import('./listing/offers-listing.component').then(m => m.OffersListingComponent),
        // The compact list next to an open offer
        data: {listingPane: true},
      },
      {
        path: 'offer-wizard',
        loadComponent: () => import('./create/offer-create.component').then(m => m.OfferCreateComponent),
        canDeactivate: [unsavedChangesGuard],
      },
      {
        path: 'details/:id',
        data: {splitView: true},
        loadComponent: () => import('./details/offer-details.component').then(m => m.OfferDetailsComponent),
        children: [
          {path: '', redirectTo: 'offer-details', pathMatch: 'full'},
          {
            path: 'offer-details',
            loadComponent: () => import('./details/details-tab/offer-details-tab.component').then(m => m.OfferDetailsTabComponent),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: 'offer-content',
            loadComponent: () => import('./details/content/offer-content.component').then(m => m.OfferContentComponent),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: 'attributes-offer',
            loadComponent: () => import('./details/attributes/offer-attributes.component').then(m => m.OfferAttributesComponent),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: 'offer-media',
            loadComponent: () => import('./details/media/offer-media.component').then(m => m.OfferMediaComponent),
          },
          {
            path: 'offer-articles',
            loadComponent: () => import('./details/articles/offer-articles.component').then(m => m.OfferArticlesComponent),
          },
          {
            path: 'offer-visitors',
            loadComponent: () => import('./details/visitors/offer-visitors.component').then(m => m.OfferVisitorsComponent),
          },
          {
            path: 'amg-dashboard',
            loadComponent: () => import('./details/amg-dashboard/offer-amg-dashboard.component').then(m => m.OfferAmgDashboardComponent),
          },
          {
            path: 'offer-amg',
            loadComponent: () => import('./details/amg-deals/offer-amg-deals.component').then(m => m.OfferAmgDealsComponent),
          },
          {
            path: 'amg-contents',
            loadComponent: () => import('./details/amg-contents/offer-amg-contents.component').then(m => m.OfferAmgContentsComponent),
          },
          {
            path: 'vehicles',
            loadComponent: () => import('./details/vehicles/offer-vehicles.component').then(m => m.OfferVehiclesComponent),
          },
          {
            path: 'suggested_events',
            loadComponent: () => import('./details/suggested-events/offer-suggested-events.component').then(m => m.OfferSuggestedEventsComponent),
          },
        ],
      },
    ],
  }], overrides);
}
