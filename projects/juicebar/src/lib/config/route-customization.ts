import { Route, Routes } from '@angular/router';
import { ComponentOverride, FeatureTab } from './base-app.config';

/** What a module needs to decide whether a custom tab is visible (JuiceboxService fits). */
export interface TabPermissionChecker {
  hasPermission(permission: string): boolean | void;
  hasRole(role: string): boolean;
}

export interface CustomTab {
  /** Route path of the tab, relative to its parent page */
  route: string;
  /** Translation key or plain text */
  label: string;
}

/**
 * Applies `componentOverrides` to a module's routes. The module has a single root route
 * (e.g. `users`) and `routePath` is resolved from its children:
 * - an existing path gets the override component (guards and child routes stay as they are);
 * - a missing last segment is added as a new route under its parent (new tabs, wizard steps).
 */
export function applyComponentOverrides(moduleRoutes: Routes, overrides: ComponentOverride[] = []): Routes {
  const routes = cloneRoutes(moduleRoutes);
  const [moduleRoot] = routes;

  for (const override of overrides) {
    const parentPath = override.routePath.slice(0, -1);
    const path = override.routePath[override.routePath.length - 1];
    const parent = parentPath.reduce<Route | undefined>((route, segment) =>
      route?.children?.find(child => child.path === segment), moduleRoot);

    if (!parent) {
      throw new Error(`componentOverrides: no route '${parentPath.join('/')}' in '${moduleRoot.path}'`);
    }

    const component = override.component;
    const existing = parent.children?.find(child => child.path === path && !child.redirectTo);
    if (existing) {
      delete existing.component;
      existing.loadComponent = () => Promise.resolve(component);
      // A project's own listing doesn't know the split view: no compact list next to the module's records
      if (existing.data?.['listingPane']) existing.data = {...existing.data, listingPane: false};
    } else {
      parent.children = [...(parent.children ?? []), { path, component }];
    }
  }

  return routes;
}

/** Tabs that `componentOverrides` add under `parentPath` and the current user may see. */
export function getCustomTabs(
  overrides: ComponentOverride[] | undefined,
  parentPath: string[],
  checker: TabPermissionChecker
): CustomTab[] {
  const parent = parentPath.join('/');
  return (overrides ?? [])
    .filter(override => override.tab && override.routePath.slice(0, -1).join('/') === parent)
    .filter(({ tab }) =>
      (!tab.permission || !!checker.hasPermission(tab.permission)) && (!tab.role || checker.hasRole(tab.role)))
    .map(({ routePath, tab }) => ({ route: routePath[routePath.length - 1], label: tab.label }));
}

/**
 * Adds the tabs modules give to other modules' pages (`FeatureTab`) to those pages' routes. A tab whose page the
 * project doesn't have is left out, and a path the page already has (a project's own tab) stays the project's.
 */
export function applyFeatureTabs(routes: Routes, tabs: FeatureTab[] = []): Routes {
  if (!tabs.length) return routes;
  const result = cloneRoutes(routes);
  for (const tab of tabs) {
    const [root, ...pagePath] = tab.page;
    const page = pagePath.reduce<Route | undefined>((route, segment) =>
      route?.children?.find(child => child.path === segment), result.find(route => route.path === root));
    if (!page || page.children?.some(child => child.path === tab.path)) continue;
    page.children = [...(page.children ?? []), { path: tab.path, loadComponent: tab.loadComponent }];
  }
  return result;
}

/** Tabs that modules add to `page` (its module's route first) and the current user may see. */
export function getFeatureTabs(tabs: FeatureTab[] | undefined, page: string[], checker: TabPermissionChecker): CustomTab[] {
  const address = page.join('/');
  return (tabs ?? [])
    .filter(tab => tab.page.join('/') === address)
    .filter(tab => (!tab.permission || !!checker.hasPermission(tab.permission)) && (!tab.role || checker.hasRole(tab.role)))
    .map(tab => ({ route: tab.path, label: tab.label }));
}

/**
 * The tabs in the order the old juicebox's page had them, `order` naming their routes. A tab not named there comes
 * after them, in the order it was given.
 */
export function orderTabs<T extends { route: string }>(tabs: T[], order: readonly string[]): T[] {
  const rank = (tab: T) => {
    const index = order.indexOf(tab.route);
    return index === -1 ? order.length : index;
  };
  return [...tabs].sort((a, b) => rank(a) - rank(b));
}

function cloneRoutes(routes: Routes): Routes {
  return routes.map(route => ({
    ...route,
    ...(route.children ? { children: cloneRoutes(route.children) } : {})
  }));
}
