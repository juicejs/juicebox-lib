import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {firstStockChange, OfferArticleStocksComponent, STOCK_FIELDS} from './offer-article-stocks.component';

const STOCKS = [
  {strategy: 'simple', quantity: 10, withdrawn: 2, purchaseLimit: 5, total: 20, attributes: {asset: 'asset1'}},
  {strategy: 'simple', quantity: 3},
];

describe('OfferArticleStocksComponent', () => {
  async function setup(article: Partial<Article>) {
    const shared = signal<Article | null>({_id: 'a1', type: 'ticket', name: {en_GB: 'Concert'}, ...article});
    TestBed.configureTestingModule({
      imports: [OfferArticleStocksComponent],
      providers: [...provideJuicebarTesting(), {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article: shared, offer: {_id: 'o1', name: 'Fair'}}}],
    });
    signInTestUser();
    const update = vi.spyOn(TestBed.inject(ArticlesService), 'updateSelectedStock').mockResolvedValue({success: true});
    const fixture = TestBed.createComponent(OfferArticleStocksComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    // The numbers' fields, in the tab's order
    const field = (name: string) => element.querySelectorAll<HTMLInputElement>('input[type="number"]')
      .item(STOCK_FIELDS.findIndex(stockField => stockField.prop === name));
    const type = async (name: string, value: string) => {
      field(name)!.value = value;
      field(name)!.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    const tab = fixture.debugElement.injector.get(ArticleDialogTab);
    return {fixture, element, shared, update, field, type, tab};
  }

  it('sends the quantity as given, the withdrawn quantity as it is, limits and total cut to whole numbers', () => {
    const change = firstStockChange(STOCKS[0], {quantity: 12.345, withdrawn: 99, purchaseLimit: 4.7, minimumPurchaseLimit: null, total: 7.2});
    expect(change).toEqual({
      index: 0, attributes: {asset: 'asset1'}, quantity: 12.345, withdrawn: 2,
      purchaseLimit: 4, minimumPurchaseLimit: null, total: 7,
    });
  });

  it('shows the first stock\'s numbers, Withdrawn not to be changed, and its attributes read-only', async () => {
    const {field, element} = await setup({stocks: STOCKS});
    expect(field('quantity')!.value).toBe('10');
    expect(field('withdrawn')!.disabled).toBe(true);
    expect(field('purchaseLimit')!.value).toBe('5');
    expect(element.textContent).toContain('Asset:');
    const attribute = [...element.querySelectorAll<HTMLInputElement>('input[type="text"]')];
    expect(attribute.map(input => [input.value, input.disabled])).toEqual([['asset1', true]]);
  });

  it('keeps what is typed in the dialog\'s article and sends the first stock on the dialog\'s Save', async () => {
    const {type, shared, tab, update} = await setup({stocks: STOCKS});
    await type('quantity', '12.345');
    await type('total', '');
    expect(shared()!.stocks![0]).toEqual(expect.objectContaining({quantity: 12.345, total: null}));
    expect(shared()!.stocks![1]).toEqual(STOCKS[1]);
    await tab.save();
    expect(update).toHaveBeenCalledWith('a1', {
      index: 0, attributes: {asset: 'asset1'}, quantity: 12.345, withdrawn: 2,
      purchaseLimit: 5, minimumPurchaseLimit: null, total: null,
    });
  });

  it('shows no fields for an article without stocks and sends nothing', async () => {
    const {element, tab, update} = await setup({});
    expect(element.querySelector('input')).toBeNull();
    await tab.save();
    expect(update).not.toHaveBeenCalled();
  });
});
