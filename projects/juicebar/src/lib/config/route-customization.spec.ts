import {Component} from '@angular/core';
import {Routes} from '@angular/router';
import {CUSTOMER_TAB_ORDER} from '../core/modules/entities/entities-shared';
import {applyComponentOverrides, applyFeatureTabs, getFeatureTabs, orderTabs} from './route-customization';

@Component({template: ''})
class ListingComponent {}

@Component({template: ''})
class OwnComponent {}

const moduleRoutes = (): Routes => [{
  path: 'things',
  children: [
    {path: '', component: ListingComponent, data: {listingPane: true, kept: 1}},
    {path: 'details/:id', component: ListingComponent, data: {splitView: true}},
  ],
}];

describe('applyComponentOverrides', () => {
  it('leaves the split view of a module that is not overridden', () => {
    const [root] = applyComponentOverrides(moduleRoutes());
    expect(root.children![0].data).toEqual({listingPane: true, kept: 1});
    expect(root.children![1].data).toEqual({splitView: true});
  });

  it('a project\'s own listing is not shown as the compact list next to the module\'s records', async () => {
    const [root] = applyComponentOverrides(moduleRoutes(), [{routePath: [''], component: OwnComponent}]);
    const listing = root.children![0];
    expect(await listing.loadComponent!()).toBe(OwnComponent);
    expect(listing.data).toEqual({listingPane: false, kept: 1});
  });

  it('does not change the routes it was given', () => {
    const routes = moduleRoutes();
    applyComponentOverrides(routes, [{routePath: [''], component: OwnComponent}]);
    expect(routes[0].children![0].data).toEqual({listingPane: true, kept: 1});
    expect(routes[0].children![0].component).toBe(ListingComponent);
  });
});

describe('applyFeatureTabs', () => {
  const customers = (): Routes => [{
    path: 'entities',
    children: [{path: 'details/:id', component: ListingComponent, children: [{path: 'details-entity', component: ListingComponent}]}],
  }];
  const purchases = {
    page: ['entities', 'details/:id'],
    path: 'purchases',
    loadComponent: () => Promise.resolve(OwnComponent),
    label: 'purchases',
    permission: 'commerces:role#update',
  };

  it('adds a module\'s tab to the other module\'s page', async () => {
    const [root] = applyFeatureTabs(customers(), [purchases]);
    const page = root.children![0];
    expect(page.children!.map(child => child.path)).toEqual(['details-entity', 'purchases']);
    expect(await page.children![1].loadComponent!()).toBe(OwnComponent);
  });

  it('leaves the tab out where the project has no such page, and keeps a project\'s own tab of that path', () => {
    expect(applyFeatureTabs([{path: 'users', children: []}], [purchases])).toEqual([{path: 'users', children: []}]);
    const own = applyFeatureTabs(customers(), [{...purchases, path: 'details-entity'}]);
    expect(own[0].children![0].children!.length).toBe(1);
  });

  it('does not change the routes it was given', () => {
    const routes = customers();
    applyFeatureTabs(routes, [purchases]);
    expect(routes[0].children![0].children!.length).toBe(1);
  });

  it('shows a module\'s tab only to staff with its permission', () => {
    const allowed = {hasPermission: (permission: string) => permission === 'commerces:role#update', hasRole: () => false};
    const denied = {hasPermission: () => false, hasRole: () => false};
    expect(getFeatureTabs([purchases], ['entities', 'details/:id'], allowed)).toEqual([{route: 'purchases', label: 'purchases'}]);
    expect(getFeatureTabs([purchases], ['entities', 'details/:id'], denied)).toEqual([]);
    expect(getFeatureTabs([purchases], ['users', 'details/:id'], allowed)).toEqual([]);
  });
});

describe('orderTabs', () => {
  it('puts added tabs where the old page had them, and unknown ones last in their order', () => {
    const tabs = ['details-entity', 'address-entity', 'history-entity', 'payment-entity', 'vouchers', 'own-b', 'purchases', 'own-a', 'tickets']
      .map(route => ({route}));
    expect(orderTabs(tabs, CUSTOMER_TAB_ORDER).map(tab => tab.route)).toEqual(
      ['details-entity', 'address-entity', 'tickets', 'purchases', 'history-entity', 'payment-entity', 'vouchers', 'own-b', 'own-a']);
  });
});
