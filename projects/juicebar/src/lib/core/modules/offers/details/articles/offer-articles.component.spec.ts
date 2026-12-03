import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {EditArticleDialogComponent} from '../../article-dialog/edit-article-dialog.component';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {OfferArticlesComponent} from './offer-articles.component';
import {OfferArticle} from './offer-articles.types';

const ARTICLES: OfferArticle[] = [
  {_id: 'A', type: 'product', title: {en_GB: 'Alpha'}, public: true, price: [{net: 10, vat: 'vat:19'}], stocks: [{strategy: 'stock', quantity: 5}], attributes: {}},
  {_id: 'B', type: 'ticket', title: {de_DE: 'Beta'}, public: false, price: [{net: 20, vat: 'vat:19'}], stocks: [{strategy: 'ticketstock', quantity: 5, attributes: {asset: 'asset-b'}}], attributes: {asset: {_id: 'asset-b'}}},
  {_id: 'C', type: 'product', title: {en_GB: 'Summer Ticket'}, public: true, price: [], attributes: {projectId: 'P-7'}},
];

describe('OfferArticlesComponent', () => {
  async function setup(options: {amg?: boolean, permissions?: boolean, offerArticles?: string[]} = {}) {
    TestBed.configureTestingModule({
      imports: [OfferArticlesComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    if (options.permissions !== false) {
      juicebox.setUser({_id: 'u', roles: [
        {role: 'offers:role', permissions: {'create-article': true, updated: true}},
        {role: 'assets:role', permissions: {transfer: true}},
      ], attributes: {}});
    }
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getBySchema').mockResolvedValue({success: true, payload: [{key: 'vat:19', name: 'Standard', value: 19}]});
    vi.spyOn(configuration, 'getByKey').mockResolvedValue({success: true, payload: {options: {amg_articles: !!options.amg}}});
    const offers = TestBed.inject(OffersService);
    const offer = {_id: 'o1', name: {en_GB: 'Summer Fest'}, articles: options.offerArticles ?? ['B', 'A', 'C'], wallets: [{address: '0xwallet'}]};
    const get = vi.spyOn(offers, 'get').mockResolvedValue(offer);
    const fetchArticles = vi.spyOn(offers, 'fetchArticles').mockResolvedValue(ARTICLES);
    const availability = vi.spyOn(offers, 'getArticleAvailability').mockImplementation(async (id: string) =>
      id === 'C' ? {success: false, error: 'missing_stock'} : {success: true, payload: {quantity: 5, withdrawn: 1, purchaseLimit: 4, total: 9}});
    const updateOffer = vi.spyOn(offers, 'updateOffer').mockResolvedValue({success: true});
    const addArticle = vi.spyOn(offers, 'addArticle').mockResolvedValue({success: true});
    const removeArticle = vi.spyOn(offers, 'removeArticleFromOffer').mockResolvedValue({success: true, payload: 'Article has been removed'});
    const articles = TestBed.inject(ArticlesService);
    const create = vi.spyOn(articles, 'create').mockResolvedValue({success: true, payload: {_id: 'copy', type: 'product', name: {}}});
    const put = vi.spyOn(articles, 'put').mockResolvedValue({success: true});
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const actions = vi.spyOn(juicebox, 'setActionButtons');
    const dialog = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({closed: of(true)} as never);
    const fixture = TestBed.createComponent(OfferArticlesComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const label = (key: string) => String(TestBed.inject(OffersTranslationPipe).transform(key));
    return {
      fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, label,
      get, fetchArticles, availability, updateOffer, addArticle, removeArticle, create, put, toast, crumb, actions, dialog,
    };
  }

  it('reads the offer\'s articles that are not archived and lists them in the offer\'s order, with the breadcrumb', async () => {
    const {component, fetchArticles, crumb, label} = await setup();
    expect(fetchArticles).toHaveBeenCalledWith('o1', expect.objectContaining({filters: {archived: false}}));
    expect(fetchArticles.mock.lastCall![1]).not.toHaveProperty('sort');
    expect(component.rows().map((row: any) => row._id)).toEqual(['B', 'A', 'C']);
    expect(crumb).toHaveBeenCalledWith({location: label('offer'), subject: 'Summer Fest', link: '/main/offers'});
  });

  it('shows the gross price, the title struck through where not public, and 0 where the availability can\'t be read', async () => {
    const {component, element} = await setup();
    const rows = component.rows();
    expect(rows.map((row: any) => row.price)).toEqual([23.8, 11.9, '']);
    expect(element.querySelector('.struck')?.textContent).toContain('Beta');
    expect(element.querySelector('.struck')?.textContent).toContain('[DE]');
    const c = rows.find((row: any) => row._id === 'C');
    expect(c.available).toBe(0);
    expect(c.withdrawn).toBeNull();
    expect(c.bar.text).toBe('');
    expect(rows.find((row: any) => row._id === 'A').bar.text).toBe('5 / 9');
  });

  it('sorts only by Price and Short description, on the backend, and keeps that order', async () => {
    const {component, fetchArticles} = await setup();
    const sortable = component.columns().filter((column: any) => column.sortable).map((column: any) => column.key);
    expect(sortable).toEqual(['price', 'shortDescription']);
    fetchArticles.mockResolvedValue([ARTICLES[0], ARTICLES[1], ARTICLES[2]]);
    component.onSort({prop: 'price', dir: 'desc'});
    await Promise.resolve();
    await new Promise(resolve => setTimeout(resolve));
    expect(fetchArticles).toHaveBeenLastCalledWith('o1', expect.objectContaining({sort: {prop: 'prices.0.net', dir: 'desc'}, language: 'en_GB'}));
    expect(component.rows().map((row: any) => row._id)).toEqual(['A', 'B', 'C']);
    component.onSort({prop: 'shortDescription', dir: 'asc'});
    expect(fetchArticles).toHaveBeenLastCalledWith('o1', expect.objectContaining({sort: {prop: 'shortDescription.en_GB', dir: 'asc'}}));
  });

  it('with amg_articles shows "Project ID" and no Availability, Withdrawn or Purchase Limit', async () => {
    const {component} = await setup({amg: true});
    const keys = component.columns().map((column: any) => column.key);
    expect(keys).toContain('projectId');
    expect(keys).not.toContain('available');
    expect(keys).not.toContain('withdrawn');
    expect(keys).not.toContain('purchaseLimit');
    expect(keys).toContain('bar');
  });

  it('moving the last article down puts it on top and stores the offer\'s new order', async () => {
    const {component, updateOffer, get} = await setup();
    component.move(component.rows()[2], 'down');
    expect(component.rows().map((row: any) => row._id)).toEqual(['C', 'B', 'A']);
    await new Promise(resolve => setTimeout(resolve));
    expect(updateOffer).toHaveBeenCalledWith('o1', {articles: ['C', 'B', 'A']});
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('keeps an archived article not listed in its place when moving', async () => {
    const {component, updateOffer} = await setup({offerArticles: ['A', 'X', 'B', 'C']});
    // Listed A, B, C (X archived): C up
    component.move(component.rows()[2], 'up');
    await new Promise(resolve => setTimeout(resolve));
    expect(updateOffer).toHaveBeenCalledWith('o1', {articles: ['A', 'X', 'C', 'B']});
  });

  it('a move while the list is sorted drops the sort and works in the offer\'s own order, as the old tab', async () => {
    const {component, updateOffer} = await setup({offerArticles: ['A', 'B', 'C']});
    // Shown sorted, C first
    (component as any).sort.set({prop: 'price', dir: 'desc'});
    (component as any).listed.update((rows: any[]) => [...rows].reverse());
    component.move(component.rows().find((row: any) => row._id === 'C'), 'up');
    expect((component as any).sort().prop).toBe('');
    await new Promise(resolve => setTimeout(resolve));
    expect(updateOffer).toHaveBeenCalledWith('o1', {articles: ['A', 'C', 'B']});
  });

  it('without the permissions "Create", "Add", "Copy", "Transfer" and "Remove" are off', async () => {
    const {element, actions} = await setup({permissions: false});
    expect(actions.mock.lastCall![0].map(button => button.permissions)).toEqual(['offers:role#create-article', 'offers:role#create-article']);
    const buttons = Array.from(element.querySelectorAll<HTMLButtonElement>('.dt-row-actions button'));
    expect(buttons.length).toBe(9);
    expect(buttons.every(button => button.disabled)).toBe(true);
  });

  it('copies "Summer Ticket" into the offer and says "Article copied."', async () => {
    const {component, create, put, addArticle, toast, fetchArticles, label} = await setup();
    const reads = fetchArticles.mock.calls.length;
    await component.copy(component.rows().find((row: any) => row._id === 'C'));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({name: 'Summer Ticket(1)', type: 'product'}), 'en_GB');
    expect(put).toHaveBeenCalledWith('copy', expect.objectContaining({name: 'Summer Ticket(1)', public: true}));
    expect(addArticle).toHaveBeenCalledWith('o1', 'copy');
    expect(toast).toHaveBeenCalledWith('success', label('article_copied'));
    expect(fetchArticles.mock.calls.length).toBe(reads + 1);
  });

  it('a refused change of the copy shows its own error, and the row copies the same way again', async () => {
    const {component, put, create, toast, addArticle, fetchArticles} = await setup();
    put.mockResolvedValue({success: false, error: 'update_failed'});
    const reads = fetchArticles.mock.calls.length;
    const row = component.rows().find((item: any) => item._id === 'C');
    await component.copy(row);
    expect(toast).toHaveBeenCalledWith('error', 'update_failed');
    expect(addArticle).not.toHaveBeenCalled();
    expect(fetchArticles.mock.calls.length).toBe(reads);
    await component.copy(row);
    expect(create.mock.calls[1][0]).toEqual(create.mock.calls[0][0]);
  });

  it('asks before removing, then says "Article has been removed" and reads the tab again', async () => {
    const {component, dialog, removeArticle, toast, get, label} = await setup();
    component.remove(component.rows().find((row: any) => row._id === 'C'));
    expect(dialog.mock.lastCall![1]).toEqual({data: {action: label('remove_from_offer'), subject: 'Summer Ticket'}});
    await new Promise(resolve => setTimeout(resolve));
    expect(removeArticle).toHaveBeenCalledWith('o1', 'C');
    expect(toast).toHaveBeenCalledWith('success', label('Article has been removed'));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('"Show archived" lists the archived articles, also when "Edit article" is closed afterwards', async () => {
    const {component, fetchArticles, dialog} = await setup();
    component.setShowArchived(true);
    expect(fetchArticles).toHaveBeenLastCalledWith('o1', expect.objectContaining({filters: {archived: true}}));
    component.open(component.rows()[0]);
    expect(dialog).toHaveBeenLastCalledWith(EditArticleDialogComponent,
      expect.objectContaining({data: {articleId: 'B', offer: expect.objectContaining({_id: 'o1'})}, disableClose: true, position: 'top'}));
    expect(fetchArticles).toHaveBeenLastCalledWith('o1', expect.objectContaining({filters: {archived: true}}));
  });

  it('"Transfer" gives the dialog the asset kept in the article\'s attributes, the first stock\'s quantity and the wallet', async () => {
    const {component, dialog} = await setup();
    component.transfer(component.rows()[0]);
    expect(dialog.mock.lastCall![1]).toEqual({data: {assetId: 'asset-b', maxAmount: 5, originAddress: '0xwallet'}, disableClose: true});
  });
});
