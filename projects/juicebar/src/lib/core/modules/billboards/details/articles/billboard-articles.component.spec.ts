import {EventEmitter} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {AddArticleDialogComponent} from './add-article-dialog.component';
import {BillboardArticlesComponent} from './billboard-articles.component';

describe('BillboardArticlesComponent', () => {
  const NAMES: Record<string, Record<string, string>> = {a1: {en_GB: 'Mug'}, a2: {de_DE: 'Tasse'}, a3: {en_GB: 'Plate'}, a4: {en_GB: 'Bowl'}};

  async function setup(answer: unknown = {success: true, payload: {_id: 'b1', title: {en_GB: 'Vendor'}, articles: ['a3', 'gone', 'a1', 'a2']}}) {
    TestBed.configureTestingModule({
      imports: [BillboardArticlesComponent],
      providers: [
        ...provideJuicebarTesting(),
        BillboardsTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'b1'})}}}},
      ],
    });
    signInTestUser();
    const billboards = TestBed.inject(BillboardsService);
    const get = vi.spyOn(billboards, 'get').mockResolvedValue(answer as never);
    const removeArticle = vi.spyOn(billboards, 'removeArticle').mockResolvedValue({success: true});
    // The first article answers last: the list still follows the billboard's order
    const fetchById = vi.spyOn(TestBed.inject(ArticlesService), 'get').mockImplementation(async (id: string) => {
      if (id === 'a3') for (let tick = 0; tick < 5; tick++) await Promise.resolve();
      return NAMES[id] ? {success: true, payload: {_id: id, type: 'product', name: NAMES[id]}} : {success: false, error: 'not_found'};
    });
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const actions = vi.spyOn(juicebox, 'setActionButtons');
    const added = new EventEmitter<string[]>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({componentInstance: {added}} as never);
    const fixture = TestBed.createComponent(BillboardArticlesComponent);
    fixture.autoDetectChanges();
    await settle(fixture, 5);
    const label = (key: string) => TestBed.inject(BillboardsTranslationPipe).transform(key);
    const names = () => (fixture.componentInstance as any).rows().map((row: {name: string}) => row.name);
    return {fixture, component: fixture.componentInstance as any, get, removeArticle, fetchById, toast, crumb, actions, open, added, label, names};
  }

  it('lists the billboard\'s articles by name in the billboard\'s order, leaving out one that cannot be read', async () => {
    const {names, get, fetchById, component, label} = await setup();
    expect(get).toHaveBeenCalledWith('b1');
    expect(fetchById.mock.calls.map(call => call[0])).toEqual(['a3', 'gone', 'a1', 'a2']);
    // A name only in German shows to an admin working in English
    expect(names()).toEqual(['Plate', 'Mug', 'Tasse']);
    expect(component.columns.map((column: {label: string}) => column.label)).toEqual([label('name'), label('action')]);
  });

  it('sets the breadcrumb "Billboards" with the billboard\'s title and puts "Add" above the list', async () => {
    const {crumb, actions, label} = await setup();
    expect(crumb).toHaveBeenCalledWith({location: label('billboards'), subject: 'Vendor', link: '/main/billboards'});
    expect(actions.mock.calls[0][0].map(button => button.title)).toEqual([label('add')]);
  });

  it('the bin takes the article off at once, asks nothing, shows nothing and sends `deleteArticle`', async () => {
    const {component, names, removeArticle, open, toast, get} = await setup();
    component.remove(component.rows()[1]);
    expect(names()).toEqual(['Plate', 'Tasse']);
    expect(removeArticle).toHaveBeenCalledWith('b1', 'a1');
    expect(open).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('"Add" opens "Add article", which Escape and a click outside leave open; its list is read and shown', async () => {
    const {component, open, added, fixture, names, fetchById} = await setup();
    component.add();
    expect(open).toHaveBeenCalledWith(AddArticleDialogComponent, {data: {billboardId: 'b1'}, disableClose: true, closeOnEscape: false});
    fetchById.mockClear();
    added.emit(['a3', 'a1', 'a4']);
    await settle(fixture, 5);
    expect(fetchById.mock.calls.map(call => call[0])).toEqual(['a3', 'a1', 'a4']);
    expect(names()).toEqual(['Plate', 'Mug', 'Bowl']);
  });

  it('where the billboard cannot be read, nothing is listed and no breadcrumb is set', async () => {
    const {names, crumb, fetchById} = await setup({success: false, error: 'not_found'});
    expect(names()).toEqual([]);
    expect(crumb).not.toHaveBeenCalled();
    expect(fetchById).not.toHaveBeenCalled();
  });
});
