import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {AssetsService} from '../../../shared/components/asset-selector/assets.service';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {ListingStateService} from '../../../shared/components/listing-pane/listing-pane';
import {ArticlesService} from '../articles.service';
import {Article, ArticleType} from '../articles.types';
import {ArticlesTranslationPipe} from '../i18n/articles.translation';
import {ArticleCreateComponent} from './article-create.component';
import {ArticleFormComponent, strategyParameters} from './article-form.component';
import {StockStrategiesService, StockStrategy} from './stock-strategies.service';

const STRATEGIES: Record<string, StockStrategy[]> = {
  product: [{key: 'stock', name: 'Stock', params: {purchaseLimit: {type: 'number'}, total: {type: 'number', required: true}}}],
  ticket: [{key: 'ticketstock', name: 'Tickets', params: {ticket: {type: 'reference:asset', required: true}, total: {type: 'number'}}}],
  voucher: [
    {key: 'voucherstock', name: 'Vouchers', params: {voucher: {type: 'reference:asset', required: true}, label: {type: 'text'}}},
    {key: 'other', name: 'Other', params: {label: {type: 'text'}}},
  ],
  empty: [],
};

describe('ArticleFormComponent', () => {
  async function setup(types: ArticleType[] = [{name: 'product', title: 'Product'}, {name: 'ticket', title: 'Ticket'}, {name: 'voucher'}]) {
    TestBed.configureTestingModule({
      imports: [ArticleCreateComponent],
      providers: [...provideJuicebarTesting(), provideRouter([{path: '**', children: []}]), ArticlesTranslationPipe],
    });
    signInTestUser();
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getByKey').mockResolvedValue({success: true, payload: {options: {types}}});
    vi.spyOn(configuration, 'getBySchema').mockResolvedValue({success: true, payload: [{key: 'vat:19', name: 'Standard', value: 19}]});
    const strategies = vi.spyOn(TestBed.inject(StockStrategiesService), 'getAvailableStockStrategies')
      .mockImplementation(async (type: string) => ({success: true, payload: STRATEGIES[type] ?? []}));
    vi.spyOn(TestBed.inject(AssetsService), 'get').mockImplementation(async (id: string) => ({
      success: true,
      payload: {id, strategy: {key: id === 'calendar' ? 'tickets:calendar' : 'vouchers', params: {}}},
    }));
    const create = vi.spyOn(TestBed.inject(ArticlesService), 'create').mockResolvedValue({success: true, payload: {_id: 'new'} as Article});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const navigation = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(ArticleCreateComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const formComponent = fixture.debugElement.query(debug => debug.componentInstance instanceof ArticleFormComponent)
      .componentInstance as any;
    const element = fixture.nativeElement as HTMLElement;
    const createButton = () => element.querySelector<HTMLButtonElement>('.form-actions button')!;
    return {fixture, element, form: formComponent, controls: formComponent.form.controls, strategies, create, toast, navigation, createButton};
  }

  /** Fills what "Create" needs for a product */
  function fillProduct(controls: any): void {
    controls.name.setValue('Summer Ticket');
    controls.vat.setValue('vat:19');
    controls.gross.setValue(119);
    controls.net.setValue(100);
    controls.quantity.setValue(10);
    controls.params.controls.total?.setValue('50');
  }

  it('starts on the first type, whose one strategy shows no stock type and its parameters Total above Purchase limit', async () => {
    const {form, controls, strategies, element, navigation} = await setup();
    expect(controls.type.value).toBe('product');
    expect(strategies).toHaveBeenCalledWith('product');
    expect(form.parameters().map((parameter: {name: string}) => parameter.name)).toEqual(['total', 'purchaseLimit']);
    expect(element.querySelector('app-select[formcontrolname="stockType"]')).toBeNull();
    expect(navigation).toHaveBeenCalledWith({location: 'Articles', subject: 'Create article', link: '/main/article'});
  });

  it('puts Total first', () => {
    expect(strategyParameters({key: 'k', name: 'n', params: {a: {type: 'text'}, total: {type: 'number'}}}).map(p => p.name)).toEqual(['total', 'a']);
  });

  it('a net of 100 with a rate of 19 gives a gross of 119; a gross of 119 then gives a net of 100', async () => {
    const {form, controls} = await setup();
    controls.vat.setValue('vat:19');
    form.onNet('100');
    expect(controls.gross.value).toBe(119);
    controls.net.setValue(null);
    form.onGross('119');
    expect(controls.net.value).toBe(100);
  });

  it('works nothing out before a rate is chosen; a rate works out the gross from the net', async () => {
    const {form, controls} = await setup();
    form.onNet('100');
    expect(controls.gross.value).toBeNull();
    controls.net.setValue(100);
    controls.vat.setValue('vat:19');
    form.onVat('vat:19');
    expect(controls.gross.value).toBe(119);
  });

  it('a voucher of 50 shows its quantity; 60 is too big and keeps "Create" off; another type clears the limit', async () => {
    const {form, controls, element, fixture, createButton} = await setup();
    controls.type.setValue('voucher');
    await form.selectType('voucher');
    await settle(fixture);
    expect(element.querySelector('app-select[formcontrolname="stockType"]')).not.toBeNull();
    await form.assetSelected({id: 'v1', title: {en_GB: 'Gift'}, quantity: 50}, form.parameters()[0]);
    await settle(fixture);
    expect(element.textContent).toContain('Available quantity: 50');
    fillProduct(controls);
    controls.params.controls.voucher.setValue('v1');
    controls.quantity.setValue(60);
    await settle(fixture);
    expect(element.textContent).toContain('Your quantity is too big');
    expect(createButton().disabled).toBe(true);
    await form.selectType('product');
    await settle(fixture);
    expect(controls.quantity.errors).toBeNull();
    expect(element.textContent).not.toContain('Your quantity is too big');
    expect(form.selectedAsset()).toBeNull();
  });

  it('a ticket asset sold by tickets:calendar shows the hint about the whole booking period; each parameter shows once', async () => {
    const {form, controls, element, fixture} = await setup();
    controls.type.setValue('ticket');
    await form.selectType('ticket');
    await settle(fixture);
    expect(element.querySelectorAll('app-asset-selector').length).toBe(1);
    expect(element.querySelectorAll('input[placeholder="Total"]').length).toBe(1);
    await form.assetSelected({id: 'calendar', title: {en_GB: 'Day'}, quantity: 9}, form.parameters().find((p: {name: string}) => p.name === 'ticket'));
    await settle(fixture);
    expect(element.textContent).toContain('Please enter the total number of desired, available tickets over the entire booking period.');
  });

  it('creating "Summer Ticket" sends its slug, the price and the stock; "Article created" shows and the listing opens', async () => {
    const {controls, fixture, create, toast, createButton} = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const forget = vi.spyOn(TestBed.inject(ListingStateService), 'forget');
    fillProduct(controls);
    controls.params.controls.purchaseLimit.setValue('4');
    controls.startDate.setValue({year: 2026, month: 12, day: 1});
    controls.fromTime.setValue({hour: 10, minute: 0, second: 0});
    controls.endDate.setValue({year: 2026, month: 12, day: 3});
    controls.toTime.setValue({hour: 18, minute: 30, second: 0});
    await settle(fixture);
    expect(createButton().disabled).toBe(false);
    createButton().click();
    await settle(fixture);
    expect(create).toHaveBeenCalledWith({
      name: 'Summer Ticket',
      slug: 'summer-ticket',
      type: 'product',
      price: {net: 100, vat: 'vat:19', currency: null},
      stocks: {strategy: 'stock', quantity: 10, params: {total: 50, purchaseLimit: 4}},
      attributes: {startDate: new Date(2026, 11, 1, 10, 0, 0), endDate: new Date(2026, 11, 3, 18, 30, 0)},
    }, 'en_GB');
    expect(toast).toHaveBeenCalledWith('success', 'Success', 'Article created');
    expect(forget).toHaveBeenCalledWith('articles');
    expect(navigate).toHaveBeenCalledWith('/main/article');
  });

  it('a date without a time is sent at midnight, a time without a date not at all', async () => {
    const {form, controls, fixture, create} = await setup();
    fillProduct(controls);
    controls.startDate.setValue({year: 2026, month: 12, day: 1});
    controls.toTime.setValue({hour: 8, minute: 0, second: 0});
    await settle(fixture);
    await form.submit();
    expect(create.mock.lastCall![0]['attributes']).toEqual({startDate: new Date(2026, 11, 1, 0, 0, 0), endDate: null});
  });

  it('Enter in a field creates the article as "Create" does', async () => {
    const {controls, fixture, create, element} = await setup();
    fillProduct(controls);
    await settle(fixture);
    element.querySelector('input[formcontrolname="name"]')!.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    await settle(fixture);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('with ticket first, an article created without choosing another type is sent as a ticket', async () => {
    const {form, controls, fixture, create} = await setup([{name: 'ticket'}, {name: 'product'}]);
    expect(controls.type.value).toBe('ticket');
    fillProduct(controls);
    controls.params.controls.ticket.setValue('t1');
    await settle(fixture);
    await form.submit();
    expect(create.mock.lastCall![0]).toEqual(expect.objectContaining({type: 'ticket', stocks: {strategy: 'ticketstock', quantity: 10, params: {ticket: 't1', total: 50}}}));
  });

  it('without types "Create" stays off; clearing the type keeps it off; a type without a strategy shows no parameter', async () => {
    const none = await setup([]);
    expect(none.strategies).not.toHaveBeenCalled();
    expect(none.createButton().disabled).toBe(true);
    TestBed.resetTestingModule();
    const {form, controls, fixture, createButton} = await setup();
    fillProduct(controls);
    await settle(fixture);
    expect(createButton().disabled).toBe(false);
    await form.selectType(null);
    await settle(fixture);
    expect(createButton().disabled).toBe(true);
    await form.selectType('empty');
    await settle(fixture);
    expect(form.parameters()).toEqual([]);
    expect(createButton().disabled).toBe(true);
  });

  it('a required parameter of 0 counts as empty', async () => {
    const {controls, fixture, createButton} = await setup();
    fillProduct(controls);
    controls.params.controls.total.setValue('0');
    await settle(fixture);
    expect(createButton().disabled).toBe(true);
  });

  it('an empty, touched Gross shows only "You must include price."', async () => {
    const {controls, element, fixture} = await setup();
    controls.gross.markAsTouched();
    controls.gross.setValue(null);
    await settle(fixture);
    expect(element.querySelectorAll('app-error').length).toBe(1);
    expect(element.querySelector('app-error')?.textContent?.trim()).toBe('You must include price.');
  });

  it('a refusal shows the backend\'s reason under "Error" and the form stays; no answer shows "Error" alone', async () => {
    const {form, controls, fixture, create, toast} = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fillProduct(controls);
    await settle(fixture);
    create.mockResolvedValue({success: false, error: 'not_allowed'});
    await form.submit();
    expect(toast).toHaveBeenLastCalledWith('error', 'Error', '@not_allowed');
    create.mockResolvedValue(undefined as never);
    await form.submit();
    expect(toast).toHaveBeenLastCalledWith('error', 'Error', undefined);
    expect(controls.name.value).toBe('Summer Ticket');
    expect(navigate).not.toHaveBeenCalled();
  });
});
