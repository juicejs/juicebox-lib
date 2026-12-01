import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {EditPriceDialogComponent} from './edit-price-dialog.component';
import {ArticlePricesComponent, priceRows} from './article-prices.component';

const VATS = [{key: 'vat:19', name: 'Standard', value: 19}];
const TERMS = [{key: 'term:default', name: 'Default', currency: 'EUR'}];

describe('priceRows', () => {
  it('shows a net of 10 with a rate of 19 in eur as "10.00 €" and its gross as "11.90 €"', () => {
    const [row] = priceRows([{term: 'term:default', net: 10, vat: 'vat:19', currency: 'eur'}], TERMS, VATS);
    expect(row).toEqual(expect.objectContaining({term: 'Default', net: '10.00 €', vat: 'Standard - 19', gross: '11.90 €', currency: 'eur'}));
  });

  it('shows nothing under Net and Gross for a net of 0', () => {
    const [row] = priceRows([{net: 0, vat: 'vat:19', currency: 'EUR'}], TERMS, VATS);
    expect(row.net).toBe('');
    expect(row.gross).toBe('');
  });

  it('lists a price without a currency with its term\'s, a term no configuration has by its key', () => {
    const [withTerm, unknown] = priceRows([
      {term: 'term:default', net: 5, vat: 'vat:19'},
      {term: 'term:other', net: 5, vat: 'vat:7', currency: 'XYZ'},
    ], TERMS, VATS);
    expect(withTerm.currency).toBe('EUR');
    expect(withTerm.net).toBe('5.00 €');
    expect(unknown.term).toBe('term:other');
    // No symbol for the currency, no rate for the key: the number alone, the net as the gross
    expect(unknown.net).toBe('5.00');
    expect(unknown.vat).toBe('');
    expect(unknown.gross).toBe('5.00');
  });
});

describe('ArticlePricesComponent', () => {
  async function setup(article: Partial<Article>) {
    TestBed.configureTestingModule({
      imports: [ArticlePricesComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const stored: Article = {_id: 'a1', type: 'product', name: {en_GB: 'Rope'}, attributes: {}, prices: [
      {term: 'term:default', net: 10, vat: 'vat:19'},
    ], ...article};
    const get = vi.spyOn(TestBed.inject(ArticlesService), 'get').mockResolvedValue({success: true, payload: stored});
    const deletePrice = vi.spyOn(TestBed.inject(ArticlesService), 'deletePrice')
      .mockResolvedValue({success: true, payload: 'price_has_been_deleted'});
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getBySchema').mockImplementation(async (schema: string) =>
      ({success: true, payload: schema === 'pricing:vat' ? VATS : TERMS}));
    const juicebox = TestBed.inject(JuiceboxService);
    const actions = vi.spyOn(juicebox, 'setActionButtons');
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const confirmed = new Subject<boolean>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockImplementation(component =>
      ({closed: component === EditPriceDialogComponent ? new Subject() : confirmed}) as never);
    const fixture = TestBed.createComponent(ArticlePricesComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const buttons = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.dt-row-actions button'));
    return {fixture, element, component: fixture.componentInstance as any, get, deletePrice, actions, toast, open, confirmed, buttons};
  }

  it('an article with a channel and of type product: no "Add price", a click on a row opens nothing, the edit button is off', async () => {
    const {component, actions, open, buttons} = await setup({attributes: {channel: 'carlstahl:channel:germany'}});
    expect(actions).toHaveBeenLastCalledWith([]);
    component.onSelect(component.rows()[0]);
    expect(open).not.toHaveBeenCalled();
    const [remove, edit] = buttons();
    expect(remove.disabled).toBe(false);
    expect(edit.disabled).toBe(true);
  });

  it('an article without a channel and of type product: "Add price", its edit buttons off, a click on a row opens "Edit price"', async () => {
    const {component, actions, open, buttons} = await setup({});
    expect(actions.mock.lastCall![0]).toEqual([expect.objectContaining({title: 'Add price'})]);
    expect(buttons()[1].disabled).toBe(true);
    component.onSelect(component.rows()[0]);
    expect(open).toHaveBeenCalledWith(EditPriceDialogComponent, expect.objectContaining({
      data: {articleId: 'a1', price: {term: 'term:default', vat: 'vat:19', net: 10, currency: 'EUR', index: 0}},
      disableClose: true,
      closeOnEscape: false,
    }));
  });

  it('deletes the price as stored, without its term\'s currency or a gross, and reads the tab again', async () => {
    const {buttons, confirmed, deletePrice, toast, get, open, fixture} = await setup({});
    buttons()[0].click();
    expect(open.mock.lastCall![1]).toEqual({data: {subject: 'Default', action: 'delete', destructive: true}});
    confirmed.next(true);
    await settle(fixture);
    expect(deletePrice).toHaveBeenCalledWith('a1', {price: {term: 'term:default', net: 10, vat: 'vat:19'}});
    expect(toast).toHaveBeenCalledWith('success', 'Price has been deleted!');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('cancelling the delete question leaves the row\'s place, so editing it changes it in place', async () => {
    const {component, buttons, confirmed, deletePrice, open, fixture} = await setup({type: 'training'});
    buttons()[0].click();
    confirmed.next(false);
    await settle(fixture);
    expect(deletePrice).not.toHaveBeenCalled();
    component.onSelect(component.rows()[0]);
    expect((open.mock.lastCall![1] as any).data.price.index).toBe(0);
  });
});
