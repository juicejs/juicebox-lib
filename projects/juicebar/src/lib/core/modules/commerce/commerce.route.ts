import {Routes} from '@angular/router';
import {ComponentOverride} from '../../../config/base-app.config';
import {applyComponentOverrides} from '../../../config/route-customization';

/**
 * The old juicebox's commerce routes (`main/commerce/...`), so links to them keep working: the listing, and an order
 * with its tabs beside the compact listing (the split view).
 */
export function buildCommerceRoute(overrides?: ComponentOverride[]): Routes {
  return applyComponentOverrides([{
    path: 'commerce',
    children: [
      {
        path: '',
        loadComponent: () => import('./listing/commerce-listing.component').then(m => m.CommerceListingComponent),
        // The compact list next to an open order
        data: {listingPane: true},
      },
      {
        path: 'details/:id',
        data: {splitView: true},
        loadComponent: () => import('./details/order-details.component').then(m => m.OrderDetailsComponent),
        children: [
          {path: '', redirectTo: 'details-commerce', pathMatch: 'full'},
          {
            path: 'details-commerce',
            loadComponent: () => import('./details/details-tab/order-details-tab.component').then(m => m.OrderDetailsTabComponent),
          },
          {
            path: 'attributes-commerce',
            loadComponent: () => import('./attributes/order-attributes.component').then(m => m.OrderAttributesComponent),
          },
          {
            path: 'items-commerce',
            loadComponent: () => import('./items/order-items.component').then(m => m.OrderItemsComponent),
          },
          {
            path: 'customer-commerce',
            loadComponent: () => import('./details/customer-tab/order-customer-tab.component').then(m => m.OrderCustomerTabComponent),
          },
          {
            path: 'state-logs-commerce',
            loadComponent: () => import('./details/state-logs/state-logs-tab.component').then(m => m.StateLogsTabComponent),
          },
        ],
      },
    ],
  }], overrides);
}
