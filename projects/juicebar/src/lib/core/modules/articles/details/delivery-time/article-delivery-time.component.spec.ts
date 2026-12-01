import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleDeliveryTimeComponent, deliveryRowsOf} from './article-delivery-time.component';

describe('ArticleDeliveryTimeComponent', () => {
  async function setup(article: Partial<Article>) {
    TestBed.configureTestingModule({
      imports: [ArticleDeliveryTimeComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ArticlesService), 'get')
      .mockResolvedValue({success: true, payload: {_id: 'a1', type: 'product', name: {en_GB: 'Rope'}, ...article}});
    const navigation = vi.spyOn(TestBed.inject(JuiceboxService), 'navigationEvent');
    const fixture = TestBed.createComponent(ArticleDeliveryTimeComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const cells = () => [...element.querySelectorAll('tr.clickable-row')]
      .map(row => [...row.querySelectorAll('td')].map(cell => cell.textContent!.trim()));
    const label = (key: string) => String(TestBed.inject(ArticlesTranslationPipe).transform(key));
    return {fixture, element, cells, label, navigation};
  }

  it('lists one row per stock, also for an article without prices, all on one page', async () => {
    const stocks = [
      {strategy: 'simple', deliveryStrategy: 'standard', delivery: 3},
      {strategy: 'simple', deliveryStrategy: 'express', delivery: 1},
    ];
    const {cells, navigation, label} = await setup({stocks, prices: []});
    expect(cells()).toEqual([['standard', '3'], ['express', '1']]);
    expect(navigation).toHaveBeenCalledWith({
      location: label('articles'), subject: `Rope - ${label('delivery_time')}`, link: '/main/article',
    });
  });

  it('shows "No data to display" for an article without stocks', async () => {
    expect(deliveryRowsOf({_id: 'a1', type: 'product', name: 'Rope'})).toEqual([]);
    const {element, label} = await setup({});
    expect(element.textContent).toContain(label('no_data_to_display'));
  });

  it('sorts the rows by the column clicked, and opens nothing on a click on a row', async () => {
    const stocks = [{strategy: 's', deliveryStrategy: 'b', delivery: 10}, {strategy: 's', deliveryStrategy: 'a', delivery: 9}];
    const {element, fixture, cells, label} = await setup({stocks});
    const days = [...element.querySelectorAll<HTMLElement>('th')]
      .find(th => th.querySelector('.th-label')?.textContent!.trim() === label('days'))!;
    days.click();
    await settle(fixture);
    expect(cells()).toEqual([['a', '9'], ['b', '10']]);
    element.querySelector<HTMLElement>('tr.clickable-row td')!.click();
    await settle(fixture);
    expect(document.querySelector('.cdk-overlay-container .app-dialog-panel')).toBeNull();
    // No button of the tab's own (the paginator's arrows are the table's)
    expect(element.querySelector('.app-button')).toBeNull();
  });
});
