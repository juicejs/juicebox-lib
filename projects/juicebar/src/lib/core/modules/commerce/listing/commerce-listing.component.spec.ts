import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {COMMERCE_CUSTOMIZATION} from '../../../../config/base-app.config';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {CommerceService} from '../commerce.service';
import {CommerceTranslationPipe} from '../i18n/commerce.translation';
import {CommerceListingComponent} from './commerce-listing.component';

const WORKFLOWS = [{key: 'workflow:commerce'}, {key: 'workflow:marketplace'}];

describe('CommerceListingComponent', () => {
  async function setup(amgCommerce = false) {
    TestBed.configureTestingModule({
      imports: [CommerceListingComponent],
      providers: [
        ...provideJuicebarTesting(),
        provideRouter([{path: '**', children: []}]),
        CommerceTranslationPipe,
        {provide: COMMERCE_CUSTOMIZATION, useValue: {}},
      ],
    });
    signInTestUser();
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getBySchema').mockImplementation(async (schema: string) =>
      ({success: true, payload: schema === 'workflows:workflow' ? WORKFLOWS : []}));
    vi.spyOn(configuration, 'getByKey').mockImplementation(async (key: string) => {
      if (key === 'juicecommerce:commerce') return {success: true, payload: {options: {amg_commerce: amgCommerce}}};
      return {success: true, payload: {options: {states: [{state: 'cart'}, {state: 'order'}, {state: 'completed'}]}}};
    });
    const fetch = vi.spyOn(TestBed.inject(CommerceService), 'fetch').mockResolvedValue({
      success: true,
      payload: {count: 1, items: [{_id: 'o1', number: '1004', items: [], totals: {grossValue: 12.5}, workflow: {state: 'completed'}, customer: {lastname: 'Lovelace', email: 'ada@example.com'}}]},
    });
    await TestBed.inject(Router).navigateByUrl('/main/commerce');
    const fixture = TestBed.createComponent(CommerceListingComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, fetch};
  }

  it('asks for the newest changes first, hiding carts and orders, as the old listing did', async () => {
    const {fetch} = await setup();
    expect(fetch).toHaveBeenLastCalledWith(0, 10, {
      sort: {prop: 'updated', dir: 'desc'},
      filter: [],
      filters: {exclude: ['cart', 'order'], workflow: null, payment_method: '', hide_checkout_v2: true},
    });
  });

  it('shows the total once, with two decimals and EUR, and a fees column without amg_commerce', async () => {
    const {element} = await setup();
    expect(element.textContent).toContain('12.50 EUR');
    expect(element.textContent).not.toContain('12.5 ');
    expect(element.textContent).toContain('Fees');
    expect(element.textContent).not.toContain('Hide Checkout V2');
  });

  it('with amg_commerce shows the checkout v2 switch and no fees', async () => {
    const {element} = await setup(true);
    expect(element.textContent).toContain('Hide Checkout V2');
    expect(element.textContent).not.toContain('Fees');
  });

  it('a workflow without "commerce" in its key hides its own states and keeps its orders', async () => {
    const {component, fetch} = await setup();
    await component.selectWorkflow('workflow:marketplace');
    expect(fetch).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({
      filters: {exclude: ['approved-vendor', 'send-invoice', 'stock:processed'], workflow: 'workflow:marketplace', payment_method: '', hide_checkout_v2: true},
    }));
  });

  it('clearing the payment method keeps the state filter', async () => {
    const {component, fetch} = await setup();
    await component.selectWorkflow('workflow:commerce');
    component.selectState('completed');
    component.selectPaymentMethod('invoice-payment');
    component.selectPaymentMethod(null);
    await Promise.resolve();
    expect(fetch.mock.lastCall![2].filters).toEqual(
      {exclude: ['cart', 'order'], workflow: 'workflow:commerce', payment_method: null, hide_checkout_v2: true, state: 'completed'});
  });

  it('sorts by the field a column shows, the discount by the order\'s discount', async () => {
    const {component, fetch} = await setup();
    const sortable = component.columns().filter((column: {sortable?: boolean}) => column.sortable).map((column: {key: string}) => column.key);
    expect(sortable).toEqual(['number', 'invoiceNumber', 'updated', 'state', 'total', 'discount', 'lastname', 'email']);
    component.onSort({prop: 'discount', dir: 'asc'});
    expect(fetch).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({sort: {prop: 'totals.discount', dir: 'asc'}}));
  });

  it('a header filter lists from the first page with the old search term', async () => {
    const {component, fetch} = await setup();
    component.onFilter('number', '1004');
    expect(fetch).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({
      filter: [{property: 'number', term: '1004', fullText: true, language: false, languages: null}],
    }));
  });
});
