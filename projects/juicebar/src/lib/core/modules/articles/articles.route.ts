import {Routes} from '@angular/router';
import {ComponentOverride} from '../../../config/base-app.config';
import {applyComponentOverrides} from '../../../config/route-customization';
import {unsavedChangesGuard} from '../../shared/guards/unsaved-changes.guard';

/**
 * The old juicebox's article routes (`main/article/...`), so links to them keep working: the listing (also at the
 * old `listing` address), the create page, and an article with its tabs beside the compact listing (the split view).
 */
export function buildArticlesRoute(overrides?: ComponentOverride[]): Routes {
  return applyComponentOverrides([{
    path: 'article',
    children: [
      {
        path: '',
        loadComponent: () => import('./listing/articles-listing.component').then(m => m.ArticlesListingComponent),
        // The compact list next to an open article
        data: {listingPane: true},
      },
      // The old listing's address
      {path: 'listing', redirectTo: '', pathMatch: 'full'},
      {
        path: 'article-wizard',
        loadComponent: () => import('./create/article-create.component').then(m => m.ArticleCreateComponent),
      },
      {
        path: 'details/:id',
        data: {splitView: true},
        loadComponent: () => import('./details/article-details.component').then(m => m.ArticleDetailsComponent),
        children: [
          {path: '', redirectTo: 'details-article', pathMatch: 'full'},
          {
            path: 'details-article',
            loadComponent: () => import('./details/details-tab/article-details-tab.component').then(m => m.ArticleDetailsTabComponent),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: 'documents-article',
            loadComponent: () => import('./details/documents/article-documents.component').then(m => m.ArticleDocumentsComponent),
          },
          {
            path: 'prices-article',
            loadComponent: () => import('./details/prices/article-prices.component').then(m => m.ArticlePricesComponent),
          },
          {
            path: 'attributes-article',
            loadComponent: () => import('./details/attributes/article-attributes.component').then(m => m.ArticleAttributesComponent),
          },
          {
            path: 'description-article',
            loadComponent: () => import('./details/description/article-description.component').then(m => m.ArticleDescriptionComponent),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: 'seo-article',
            loadComponent: () => import('./details/seo/article-seo.component').then(m => m.ArticleSeoComponent),
            canDeactivate: [unsavedChangesGuard],
          },
          {
            path: 'stocks-article',
            loadComponent: () => import('./details/stocks/article-stocks.component').then(m => m.ArticleStocksComponent),
          },
          {
            path: 'deliverytime-article',
            loadComponent: () => import('./details/delivery-time/article-delivery-time.component').then(m => m.ArticleDeliveryTimeComponent),
          },
          {
            path: 'characteristics-article',
            loadComponent: () => import('./details/characteristics/article-characteristics.component').then(m => m.ArticleCharacteristicsComponent),
          },
          {
            path: 'media-article',
            loadComponent: () => import('./details/media/article-media.component').then(m => m.ArticleMediaComponent),
          },
          {
            path: 'availability-article',
            loadComponent: () => import('./details/availability/article-availability.component').then(m => m.ArticleAvailabilityComponent),
          },
          {
            path: 'schedule-article',
            loadComponent: () => import('./details/schedule/article-schedule.component').then(m => m.ArticleScheduleComponent),
          },
          {
            path: 'add-asset',
            loadComponent: () => import('./details/asset/article-asset.component').then(m => m.ArticleAssetComponent),
          },
          {
            path: 'package-article',
            loadComponent: () => import('./details/package/article-package.component').then(m => m.ArticlePackageComponent),
          },
          {
            path: 'hardtickets-article',
            loadComponent: () => import('./details/hardticket/article-hardticket.component').then(m => m.ArticleHardticketComponent),
          },
          {
            path: 'redirects-article',
            loadComponent: () => import('./details/redirects/article-redirects.component').then(m => m.ArticleRedirectsComponent),
            canDeactivate: [unsavedChangesGuard],
          },
        ],
      },
    ],
  }], overrides);
}
