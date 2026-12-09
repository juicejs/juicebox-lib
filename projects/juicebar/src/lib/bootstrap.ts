import { EnvironmentProviders, importProvidersFrom, inject, isDevMode, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideRouter, Routes } from '@angular/router';
import { BASE_APP_CONFIG, BaseAppConfig, FEATURE_TABS, JuicebarFeature, ModuleConfig } from './config/base-app.config';
import { applyFeatureTabs } from './config/route-customization';
import { DialogModule } from '@angular/cdk/dialog';
import { OverlayModule } from '@angular/cdk/overlay';
import { CdkTableModule } from '@angular/cdk/table';
import { CdkMenuModule } from '@angular/cdk/menu';
import { CdkListboxModule } from '@angular/cdk/listbox';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { DATA_TABLE_LABELS, DialogService, JSON_EDITOR_LABELS, SnackbarService } from './ui-components';
import { translatedDataTableLabels } from './core/shared/i18n/data-table-labels';
import { translatedJsonEditorLabels } from './core/shared/i18n/json-editor-labels';
import { LoginComponent } from './core/modules/main/login/login.component';
import { MainComponent } from './core/modules/main/main.component';
import { provideMain } from './core/modules/main/main.providers';
import { Juice } from './core/shared/services/juice.service';
import { JuiceboxService } from './core/shared/services/Juicebox.service';
import { authGuard } from './core/shared/guards/auth.guard';
import { clientRouteGuard } from './core/shared/guards/client-route.guard';
import { unsavedChangesGuard } from './core/shared/guards/unsaved-changes.guard';
import { BrandService } from './core/shared/services/brand.service';

export function provideJuicebar(config: BaseAppConfig, ...features: JuicebarFeature[]): EnvironmentProviders {
  // The tabs modules add to each other's pages (commerce's Purchases on a customer) go into those pages' routes
  const featureTabs = features.flatMap(f => f.tabs ?? []);
  const featureRoutes = applyFeatureTabs(features.flatMap(f => f.routes), featureTabs);
  const featureProviders = features.map(f => f.providers);

  return makeEnvironmentProviders([
    provideHttpClient(withXhr()),
    {
      provide: BASE_APP_CONFIG,
      useValue: config,
    },
    provideRouter(generateRoutes(config.modules, config.mainRoutes, featureRoutes)),
    { provide: FEATURE_TABS, useValue: featureTabs },
    DialogService,
    SnackbarService,
    importProvidersFrom(
      DialogModule,
      OverlayModule,
      CdkTableModule,
      CdkMenuModule,
      CdkListboxModule,
      DragDropModule,
    ),
    provideMain(),
    ...featureProviders,
    provideAppInitializer(() => JuiceboxProviderFactory(inject(Juice), inject(JuiceboxService), inject(BASE_APP_CONFIG))()),
    // The project's colours and favicon (config.theme), before anything renders
    provideAppInitializer(() => inject(BrandService).apply()),
    // Every data table's and JSON editor's own texts, translated once here; a project's providers below may replace them
    { provide: DATA_TABLE_LABELS, useFactory: translatedDataTableLabels },
    { provide: JSON_EDITOR_LABELS, useFactory: translatedJsonEditorLabels },
    ...(config.providers || []),
  ]);
}

function generateRoutes(modules: ModuleConfig[], mainRoutes?: ModuleConfig[], featureRoutes: Routes = []): Routes {
  const userProfileRoute: Routes = [
    {
      path: 'user-profile',
      loadComponent: () =>
        import('./core/modules/main/navigation/user-profile/user-profile-tabs.component').then(
          m => m.UserProfileTabsComponent
        ),
      canDeactivate: [unsavedChangesGuard],
      children: [
        { path: '', redirectTo: 'details', pathMatch: 'full' as const },
        {
          path: 'details',
          loadComponent: () =>
            import('./core/modules/main/navigation/user-profile/tabs/details/user-profile-details.component').then(
              m => m.UserProfileDetailsComponent
            ),
          canDeactivate: [unsavedChangesGuard],
        },
        {
          path: 'sidebar',
          loadComponent: () =>
            import('./core/modules/main/navigation/user-profile/tabs/sidebar/user-profile-sidebar.component').then(
              m => m.UserProfileSidebarComponent
            ),
          canDeactivate: [unsavedChangesGuard],
        },
      ],
    },
  ];

  const searchRoute: Routes = [
    {
      path: 'search',
      loadComponent: () =>
        import('./core/modules/main/search/search.component').then(m => m.SearchComponent),
    },
  ];

  const mainChildren = [
    // Plain /main stays empty; MainComponent then redirects to the first accessible module
    { path: '', pathMatch: 'full' as const, children: [] },
    ...userProfileRoute,
    ...searchRoute,
    ...featureRoutes,
    ...(mainRoutes?.map(m => ({
      path: m.path,
      ...(m.component ? { loadComponent: m.component } : { loadChildren: m.loadChildren }),
      // The shell already requires a login; a module's own guards (e.g. a role check) apply on top
      ...(m.guards?.length ? { canActivate: m.guards } : {}),
    })) ?? []),
    {
      path: 'not-found',
      loadComponent: () => import('./core/modules/main/not-found/not-found.component').then(m => m.NotFoundComponent),
    },
    { path: '**', redirectTo: 'not-found' },
  ];

  return [
    {
      path: 'login',
      component: LoginComponent,
      canActivate: [clientRouteGuard],
    },
    {
      // Target of the link in the password reset email (`?token=`)
      path: 'reset-password',
      loadComponent: () =>
        import('./core/modules/main/login/reset-password/reset-password.component').then(m => m.ResetPasswordComponent),
    },
    {
      // Target of the link in an invitation mail, where a backend invites users this way: the invited user sets a password
      path: 'set-password/:hash',
      loadComponent: () =>
        import('./core/modules/main/login/set-password/set-password.component').then(m => m.SetPasswordComponent),
    },
    {
      path: '',
      redirectTo: 'main',
      pathMatch: 'full' as const,
    },
    {
      path: 'main',
      component: MainComponent,
      // As in the old juicebox: every navigation under /main checks the login (e.g. a logout in another tab)
      // and the organisation's client route
      canActivateChild: [authGuard, clientRouteGuard],
      children: mainChildren,
    },
    ...modules.map(module => ({
      path: module.path,
      ...(module.component ? { loadComponent: module.component } : { loadChildren: module.loadChildren }),
      canActivate: module.guards || [authGuard],
    })),
    { path: '**', redirectTo: 'main/not-found' },
  ];
}

/**
 * Sets the API endpoint, then initialises the session.
 * - Development: `config.apiUrl` from provideJuicebar (default http://localhost:3000).
 * - Production: `config.json` next to index.html, written at deploy time:
 *   `{ "url": "https://api.example.com" | "auto", "authenticator"?: "..." }` ("auto" = same origin).
 */
export function JuiceboxProviderFactory(juice: Juice, juiceboxService: JuiceboxService, config: BaseAppConfig) {
  return async () => {
    if (config.authenticator) {
      juiceboxService.setAuthenticator(config.authenticator);
    }

    if (isDevMode()) {
      juice.setEndPoint(config.apiUrl || 'http://localhost:3000');
    } else {
      const runtimeConfig: any = await juice.loadConfiguration('config.json');
      if (runtimeConfig?.authenticator) {
        juiceboxService.setAuthenticator(runtimeConfig.authenticator);
      }
      const url = runtimeConfig?.url ?? 'auto';
      juice.setEndPoint(url === 'auto' ? window.location.protocol + '//' + window.location.host : url);
    }

    return juiceboxService.init();
  };
}
