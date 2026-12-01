import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {compareCells} from '../../table-sort';
import {ArticleStocksComponent, stockRows} from './article-stocks.component';

const STOCKS = [
  {strategy: 'simple', quantity: 10, withdrawn: 2, total: 12},
  {strategy: 'calendar', quantity: 4, withdrawn: 1, total: 5},
];

describe('ArticleStocksComponent', () => {
  async function setup(article: Partial<Article>) {
    TestBed.configureTestingModule({
      imports: [ArticleStocksComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const get = vi.spyOn(TestBed.inject(ArticlesService), 'get')
      .mockResolvedValue({success: true, payload: {_id: 'a1', type: 'product', name: {en_GB: 'Shirt'}, ...article}});
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({closed: of(true)} as any);
    const fixture = TestBed.createComponent(ArticleStocksComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, get, open};
  }

  it('lists an article\'s stocks without prices too, each with its place', () => {
    const rows = stockRows({_id: 'a1', type: 'product', name: 'Shirt', stocks: STOCKS});
    expect(rows.map(row => [row.strategy, row.index])).toEqual([['simple', 0], ['calendar', 1]]);
    expect(stockRows({_id: 'a2', type: 'product', name: 'Empty'})).toEqual([]);
  });

  it('fills the lists\' quantities on the first stock only', () => {
    const rows = stockRows({_id: 'a1', type: 'product', name: 'Shirt', stocks: STOCKS, attributes: {waitingListQuantity: 5}});
    expect(rows[0]).toEqual(expect.objectContaining({quantityBooked: 2, waitingListQuantity: 5}));
    expect(rows[1].waitingListQuantity).toBeUndefined();
  });

  it('sorts numbers as numbers and text as lowercase text', () => {
    expect([10, 9, 100].sort(compareCells)).toEqual([9, 10, 100]);
    expect(['b', 'A', 'c'].sort(compareCells)).toEqual(['A', 'b', 'c']);
  });

  it('shows the list columns only for an article that keeps a list', async () => {
    const {element} = await setup({stocks: STOCKS, attributes: {interestListQuantity: 3}});
    expect(element.textContent).toContain('Interest list');
    expect(element.textContent).toContain('Waiting list');
  });

  it('opens "Edit stock" for a stock, closed only by its × and Cancel, and lists the stocks again after a save', async () => {
    const {component, open, get} = await setup({stocks: STOCKS});
    component.open(component.rows()[1]);
    expect(open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      data: {articleId: 'a1', stock: expect.objectContaining({strategy: 'calendar', index: 1})},
      disableClose: true,
      closeOnEscape: false,
    }));
    await Promise.resolve();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('opens nothing for a stock of an article with a channel', async () => {
    const {component, open} = await setup({stocks: STOCKS, attributes: {channel: 'cs-de'}});
    component.open(component.rows()[0]);
    expect(open).not.toHaveBeenCalled();
  });
});
