import { EnvironmentProviders, inject, makeEnvironmentProviders, provideEnvironmentInitializer } from '@angular/core';
import {
  ASSETS_CUSTOMIZATION,
  BASE_APP_CONFIG,
  BaseAppConfig,
  CATEGORIES_CUSTOMIZATION,
  COMMERCE_CUSTOMIZATION,
  COMMUNICATIONS_CUSTOMIZATION,
  CONFIGURATIONS_CUSTOMIZATION,
  DASHBOARD_CUSTOMIZATION,
  ENTITIES_CUSTOMIZATION,
  EXPORTS_CUSTOMIZATION,
  LOCATIONS_CUSTOMIZATION,
  USERS_CUSTOMIZATION,
} from '../../../config/base-app.config';
import { CALENDAR_CUSTOMIZATION } from '../../../config/base-app.config';
import { BILLBOARDS_CUSTOMIZATION } from '../../../config/base-app.config';
import { OFFERS_CUSTOMIZATION } from '../../../config/base-app.config';
import { ARTICLES_CUSTOMIZATION } from '../../../config/base-app.config';
import { SidebarService } from '../../shared/services/sidebar.service';
import { MainTranslationPipe } from './i18n/main.translation';

export function provideMain(): EnvironmentProviders {
  return makeEnvironmentProviders([
    MainTranslationPipe,
    provideEnvironmentInitializer(() => {
      const sidebarService = inject(SidebarService);
      const config = inject<BaseAppConfig>(BASE_APP_CONFIG, { optional: true });
      const usersCustomization = inject(USERS_CUSTOMIZATION, { optional: true });
      const exportsCustomization = inject(EXPORTS_CUSTOMIZATION, { optional: true });
      const locationsCustomization = inject(LOCATIONS_CUSTOMIZATION, { optional: true });
      const categoriesCustomization = inject(CATEGORIES_CUSTOMIZATION, { optional: true });
      const communicationsCustomization = inject(COMMUNICATIONS_CUSTOMIZATION, { optional: true });

      if (usersCustomization != null) {
        sidebarService.registerSidebarItem('users', 'users', 'users:role', 'fa-users', 'users');
      }

      if (exportsCustomization != null) {
        sidebarService.registerSidebarItem('exports', 'exports', 'data-export:role', 'fa-table', 'exports');
      }

      // As the old juicebox registered it: the label 'locations', the route 'location'
      if (locationsCustomization != null) {
        sidebarService.registerSidebarItem('location', 'locations', 'locations:role', 'fa-map-marker', 'location');
      }

      if (categoriesCustomization != null) {
        sidebarService.registerSidebarItem('categories', 'categories', 'categories:role', 'fa-th-list', 'categories');
      }

      if (communicationsCustomization != null) {
        sidebarService.registerSidebarItem('communications', 'communications', 'communication:role', 'fa-paper-plane', 'communications');
      }

      if (inject(CONFIGURATIONS_CUSTOMIZATION, { optional: true }) != null) {
        // The old juicebox's id and address, so staff's sidebar order and links keep working
        sidebarService.registerSidebarItem('configuration', 'configurations', 'configuration:role', 'fa-tools', 'configuration');
      }

      if (inject(ENTITIES_CUSTOMIZATION, { optional: true }) != null) {
        // As the old juicebox registered it; the main dictionary reads 'entities' as "Customers"
        sidebarService.registerSidebarItem('entities', 'entities', 'entities:role', 'fa-address-book', 'entities');
      }

      if (inject(COMMERCE_CUSTOMIZATION, { optional: true }) != null) {
        // As the old juicebox registered it; the main dictionary names it
        sidebarService.registerSidebarItem('commerce', 'commerce', 'commerces:role', 'fa-cash-register', 'commerce');
      }

      if (inject(ASSETS_CUSTOMIZATION, { optional: true }) != null) {
        // The old juicebox's entry, kept although its page has been empty since 2022
        sidebarService.registerSidebarItem('assets', 'assets', 'assets:role', 'fa-university', 'assets');
      }

      if (inject(DASHBOARD_CUSTOMIZATION, { optional: true }) != null) {
        // As the old juicebox registered it; the main dictionary names it
        sidebarService.registerSidebarItem('dashboard', 'dashboard', 'dashboards:role', 'fa-tachometer-alt', 'dashboard');
      }

      if (inject(ARTICLES_CUSTOMIZATION, { optional: true }) != null) {
        // As the old juicebox registered it; the main dictionary names it
        sidebarService.registerSidebarItem('article', 'articles', 'articles:role', 'fa-tags', 'article');
      }

      if (inject(OFFERS_CUSTOMIZATION, { optional: true }) != null) {
        sidebarService.registerSidebarItem('offers', 'offers', 'offers:role', 'fa-shopping-basket', 'offers');
      }

      if (inject(BILLBOARDS_CUSTOMIZATION, { optional: true }) != null) {
        // As the old juicebox registered it; the main dictionary names it
        sidebarService.registerSidebarItem('billboards', 'billboards', 'billboards:role', 'fa-address-book', 'billboards');
      }

      if (inject(CALENDAR_CUSTOMIZATION, { optional: true }) != null) {
        sidebarService.registerSidebarItem('calendar', 'calendar', 'calendars:role', 'fa-calendar', 'calendar');
      }

      if (config?.mainRoutes) {
        config.mainRoutes.forEach(moduleConfig => {
          if (moduleConfig.navigation) {
            sidebarService.registerSidebarItem(
              moduleConfig.path,
              moduleConfig.navigation.label,
              moduleConfig.navigation.role,
              moduleConfig.navigation.icon || 'fa-circle',
              moduleConfig.path
            );
          }
        });
      }
    }),
  ]);
}
