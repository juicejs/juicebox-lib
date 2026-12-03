import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {Article} from '../../../articles/articles.types';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {OfferArticleVisitorsComponent} from './offer-article-visitors.component';

function visitors(count: number) {
  return Array.from({length: count}, (_, index) => ({id: `v${index + 1}`, firstname: 'Ana', lastname: `No${index + 1}`, quantity: index + 1}));
}

describe('OfferArticleVisitorsComponent', () => {
  async function setup(owners: unknown[], count = owners.length) {
    const shared = signal<Article | null>({_id: 'a1', type: 'ticket', name: {en_GB: 'Concert'}});
    TestBed.configureTestingModule({
      imports: [OfferArticleVisitorsComponent],
      providers: [...provideJuicebarTesting(), {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article: shared, offer: {_id: 'o1', name: 'Fair'}}}],
    });
    signInTestUser();
    const fetch = vi.spyOn(TestBed.inject(OffersService), 'fetchArticleVisitors').mockResolvedValue({owners, count});
    const fixture = TestBed.createComponent(OfferArticleVisitorsComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const tab = fixture.debugElement.injector.get(ArticleDialogTab);
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, fetch, tab};
  }

  it('reads the first 100 visitors of the article and shows 10 a page', async () => {
    const {fixture, component, fetch, element} = await setup(visitors(25));
    expect(fetch).toHaveBeenCalledWith(0, 100, 'a1');
    expect(component.rows().length).toBe(10);
    expect(element.textContent).toContain('Ana No1');
    component.changePage({pageIndex: 2, pageSize: 10, length: 25});
    await settle(fixture);
    expect(component.rows().map((row: any) => row.id)).toEqual(['v21', 'v22', 'v23', 'v24', 'v25']);
  });

  it('shows no text and no action buttons without visitors', async () => {
    const {element, component} = await setup([]);
    expect(component.loading()).toBe(false);
    expect(element.querySelector('.dt-empty-cell')?.textContent?.trim() ?? '').toBe('');
    expect(element.querySelector('button.danger')).toBeNull();
  });

  it('shows the content of a visitor\'s asset', async () => {
    const asset = {id: 'x', content: {seat: {type: 'number', label: {en_GB: 'Seat'}, value: 12}, title: {value: 'Gold'}}};
    const {component} = await setup([{id: 'v1', firstname: 'Ana', lastname: 'Horvat', quantity: 2, title: 'Dr.', asset}]);
    expect(component.rows()[0].content).toEqual([expect.objectContaining({key: 'seat', label: 'Seat', text: '12'})]);
  });

  it('saves nothing on the dialog\'s Save', async () => {
    const {tab, fetch} = await setup([]);
    await tab.save();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
