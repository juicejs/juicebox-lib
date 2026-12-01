import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {ChannelService} from '../../../shared/services/channel.service';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {ArticlesService} from '../articles.service';
import {Article, ArticlesOptions} from '../articles.types';
import {ArticlesTranslationPipe} from '../i18n/articles.translation';
import {ArticleOffersService} from './article-offers.service';
import {ArticlesListingComponent} from './articles-listing.component';

const TYPES = [{name: 'product', title: 'Product', description: 'Goods'}, {name: 'ticket', title: 'Ticket', description: 'Entry'}];

interface SetupOptions {
  options?: ArticlesOptions | null;
  amgShop?: boolean;
  articles?: Article[];
  count?: number;
  permissions?: Record<string, boolean>;
  channelAccess?: Array<{key: string; permissions: Record<string, boolean>}>;
}

describe('ArticlesListingComponent', () => {
  afterEach(() => localStorage.removeItem('filters'));

  async function setup({options = {types: TYPES}, amgShop = false, articles, count, permissions = {update: true, delete: true}, channelAccess}: SetupOptions = {}) {
    TestBed.configureTestingModule({
      imports: [ArticlesListingComponent],
      providers: [...provideJuicebarTesting(), provideRouter([{path: '**', children: []}]), ArticlesTranslationPipe],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({
      _id: 'u1', roles: [{role: 'articles:role', permissions}],
      attributes: channelAccess ? {channelAccess} : {},
    });
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getByKey').mockImplementation(async (key: string) => {
      if (key === 'juicecommerce:articles') return options ? {success: true, payload: {options}} : {success: false};
      if (key === 'amgshop') return {success: amgShop};
      return {success: false};
    });
    vi.spyOn(configuration, 'getBySchema').mockImplementation(async (schema: string) =>
      ({success: true, payload: schema === 'pricing:vat' ? [{key: 'vat:19', name: 'Standard', value: 19}] : []}));
    // Channels are configured where the project uses them (filterChannel) or the staff member has channel access
    vi.spyOn(TestBed.inject(ChannelService), 'fetchChannels').mockResolvedValue(options?.filterChannel || channelAccess ? [
      {key: 'ch:de', code: 'DE', currency: 'eur'} as any,
      {key: 'ch:at', code: 'AT', currency: 'eur'} as any,
    ] : []);
    const items = articles ?? [{
      _id: 'a1', type: 'ticket', name: {en_GB: 'Ticket'}, prices: [{net: 10, vat: 'vat:19'}],
      stocks: [{strategy: 'ticketstock', quantity: 5}], attributes: {},
    }];
    const service = TestBed.inject(ArticlesService);
    const fetch = vi.spyOn(service, 'fetch').mockResolvedValue({success: true, payload: {items, count: count ?? items.length}});
    vi.spyOn(service, 'getArticleAvailability').mockResolvedValue({success: true, payload: {quantity: 3}});
    const create = vi.spyOn(service, 'create').mockResolvedValue({success: true, payload: {_id: 'copy'} as Article});
    const put = vi.spyOn(service, 'put').mockResolvedValue({success: true});
    const fetchOffers = vi.spyOn(TestBed.inject(ArticleOffersService), 'fetchOffers').mockResolvedValue({
      offers: [{_id: 'o1', name: {fr_FR: 'Fête'}, articles: ['a1']}, {_id: 'o2', name: {en_GB: 'Gala'}, articles: ['a2']}],
    });
    const actionButtons = vi.spyOn(juicebox, 'setActionButtons');
    await TestBed.inject(Router).navigateByUrl('/main/article');
    const fixture = TestBed.createComponent(ArticlesListingComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    return {fixture, element, component: fixture.componentInstance as any, fetch, create, put, fetchOffers, actionButtons};
  }

  it('reads the first page of 10, the most recently created first, without archived articles', async () => {
    const {fetch} = await setup();
    expect(fetch).toHaveBeenLastCalledWith(0, 10, {
      sort: {prop: 'created', dir: 'desc'},
      filter: [],
      filters: {archived: false, type: ''},
    });
  });

  it('shows the name with its language, the gross price and today\'s availability', async () => {
    const {element} = await setup();
    expect(element.textContent).toContain('[EN]');
    expect(element.textContent).toContain('Ticket');
    expect(element.textContent).toContain('11.9');
    expect(element.querySelector('td:nth-child(2)')?.textContent?.trim()).toBe('3');
  });

  it('typing "rope" in the Name header lists from the first page the articles with it in the admin\'s language', async () => {
    const {component, fetch} = await setup();
    component.page.set(3);
    component.search('name', 'rope');
    expect(fetch).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({
      filter: [{property: 'name', term: 'rope', fullText: true, language: 'en_GB', languages: null}],
    }));
    fetch.mockClear();
    component.search('attributes.sapId', '');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('with filterArchived, "Show archived" lists only the archived articles from the first page', async () => {
    const {component, element, fetch} = await setup({options: {types: TYPES, filterArchived: true}});
    expect(element.textContent).toContain('Show archived');
    component.page.set(2);
    component.setShowArchived(true);
    expect(fetch).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({filters: {archived: true, type: ''}}));
  });

  it('choosing a type on the third page lists from the first; it is kept for the next opening', async () => {
    const first = await setup();
    first.component.page.set(3);
    first.component.selectType('ticket');
    expect(first.fetch).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({filters: {archived: false, type: 'ticket'}}));
    expect(JSON.parse(localStorage.getItem('filters')!).selectedType.name).toBe('ticket');
    TestBed.resetTestingModule();
    const second = await setup();
    expect(second.fetch).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({filters: {archived: false, type: 'ticket'}}));
  });

  it('with filterChannel, clearing the type keeps the chosen channels; choosing none lists all the readable ones', async () => {
    const access = [{key: 'ch:de', permissions: {read: true, create: true}}, {key: 'ch:at', permissions: {read: true}}];
    const {component, fetch} = await setup({options: {types: TYPES, filterChannel: true}, channelAccess: access});
    const channelTerm = (term: string) => ({property: 'attributes.channel', fullText: false, language: false, term});
    const activeTerm = {property: 'active', fullText: false, language: false, term: 'false'};
    expect(fetch.mock.lastCall![2]!.filter).toEqual([channelTerm('ch:de'), channelTerm('ch:at'), activeTerm]);
    component.selectChannels(['ch:at']);
    component.selectType('ticket');
    component.selectType(null);
    expect(fetch.mock.lastCall![2]!.filter).toEqual([channelTerm('ch:at'), activeTerm]);
    expect(fetch.mock.lastCall![2]!.filters).toEqual({archived: false, type: ''});
  });

  it('without filterChannel, configured channels still keep the articles to those the staff member may read, with no Channel filter', async () => {
    const {element, fetch} = await setup({channelAccess: [{key: 'ch:de', permissions: {read: true}}]});
    const terms = fetch.mock.calls.at(-1)![2]!.filter!.filter(term => term.property === 'attributes.channel').map(term => term.term);
    expect(terms).toEqual(['ch:de']);
    expect(element.textContent).not.toContain(String(TestBed.inject(ArticlesTranslationPipe).transform('channel')));
  });

  it('with filterChannel, a staff member who may read no channel sees an empty listing', async () => {
    const {fetch, element} = await setup({options: {filterChannel: true}, channelAccess: []});
    expect(fetch).not.toHaveBeenCalled();
    expect(element.textContent).toContain('No data to display');
  });

  it('with disableArticleCreation there is no "Create" and no copy button', async () => {
    const {element, actionButtons} = await setup({options: {types: TYPES, disableArticleCreation: true}});
    await new Promise(resolve => setTimeout(resolve));
    expect(actionButtons).not.toHaveBeenCalled();
    expect(element.querySelector('[aria-label^="Copy"]')).toBeNull();
  });

  it('"Create" leads to the create page; without the configuration there is none', async () => {
    const {actionButtons} = await setup();
    const [button] = actionButtons.mock.lastCall![0];
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    button.callback();
    expect(navigate).toHaveBeenCalledWith('/main/article/article-wizard');
    TestBed.resetTestingModule();
    const none = await setup({options: null});
    expect(none.actionButtons).not.toHaveBeenCalled();
  });

  it('copying "Ticket" creates "Ticket(1)", makes it private and reads the listing again', async () => {
    const {component, create, put, fetch} = await setup();
    fetch.mockClear();
    await component.copy(component.rows()[0]);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({name: 'Ticket(1)', slug: 'ticket1', type: 'ticket'}), 'en_GB');
    expect(put).toHaveBeenCalledWith('copy', expect.objectContaining({name: 'Ticket(1)', public: false}));
    expect(fetch).toHaveBeenCalled();
  });

  it('the copy button is off without update; there is no delete button without delete', async () => {
    const {element} = await setup({permissions: {}});
    const copy = element.querySelector<HTMLButtonElement>('[aria-label^="Copy"]');
    expect(copy?.disabled).toBe(true);
    expect(element.querySelector('[aria-label^="delete"]')).toBeNull();
  });

  it('without filterChannel, amgshop and removeQuantity one Quantity column shows; Quantity does not sort, Status sorts by active', async () => {
    const {component, fetch} = await setup();
    const columns = component.columns();
    expect(columns.filter((column: {key: string}) => column.key === 'quantity').length).toBe(1);
    expect(columns.find((column: {key: string}) => column.key === 'quantity').sortable).toBeFalsy();
    expect(component.quantityHint()).toBe(true);
    component.onSort({prop: 'status', dir: 'asc'});
    expect(fetch).toHaveBeenLastCalledWith(0, 10, expect.objectContaining({sort: {prop: 'active', dir: 'asc'}}));
  });

  it('with amgshop the Events header keeps the page\'s articles in an offer of that name, in any language, and is never sent', async () => {
    const articles = [
      {_id: 'a1', type: 'ticket', name: {en_GB: 'One'}, attributes: {}},
      {_id: 'a2', type: 'ticket', name: {en_GB: 'Two'}, attributes: {}},
    ];
    const {component, fetch, fetchOffers} = await setup({amgShop: true, articles});
    expect(fetchOffers).toHaveBeenCalledWith(0, 50, {});
    component.searchEvents('fête');
    expect(component.rows().map((row: {_id: string}) => row._id)).toEqual(['a1']);
    component.onPage({pageIndex: 1, pageSize: 10, length: 20});
    expect(fetch.mock.lastCall![2]!.filter).toEqual([]);
  });

  it('without amgshop there is no Events column and no offers are read', async () => {
    const {component, fetchOffers} = await setup();
    expect(component.columns().some((column: {key: string}) => column.key === 'events')).toBe(false);
    expect(fetchOffers).not.toHaveBeenCalled();
  });

  it('an article without stocks shows no availability and a quantity of 0', async () => {
    const {component} = await setup({articles: [{_id: 'a3', type: 'product', name: {en_GB: 'Bare'}, attributes: {}}]});
    expect(component.availableById()['a3'] ?? null).toBeNull();
    expect(component.rows()[0].quantity).toBe(0);
  });

  it('a click on an article opens it on its Details tab', async () => {
    const {component} = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.open(component.rows()[0]);
    expect(navigate).toHaveBeenCalledWith(['/main/article/details', 'a1', 'details-article']);
  });
});
