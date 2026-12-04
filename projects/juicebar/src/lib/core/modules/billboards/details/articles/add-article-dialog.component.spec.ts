import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {AddArticleDialogComponent} from './add-article-dialog.component';

describe('AddArticleDialogComponent (billboards)', () => {
  async function setup() {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddArticleDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {billboardId: 'b1'}},
      ],
    });
    signInTestUser();
    const billboards = TestBed.inject(BillboardsService);
    const get = vi.spyOn(billboards, 'get').mockResolvedValue({success: true, payload: {_id: 'b1', articles: ['held']}});
    const addtoBillboard = vi.spyOn(billboards, 'addtoBillboard').mockResolvedValue({success: true});
    const search = vi.spyOn(TestBed.inject(ArticlesService), 'search').mockResolvedValue({items: [
      {_id: 'held', type: 'product', name: {en_GB: 'Held'}},
      {_id: 'mug', type: 'product', name: {en_GB: 'Mug'}},
      {_id: 'tasse', type: 'product', name: {de_DE: 'Tasse'}},
      {_id: 'nameless', type: 'product', name: {}},
    ]});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(AddArticleDialogComponent);
    const added: string[][] = [];
    fixture.componentInstance.added.subscribe(list => added.push(list));
    fixture.autoDetectChanges();
    await settle(fixture);
    const addButton = () => (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[1];
    const label = (key: string) => TestBed.runInInjectionContext(() => new BillboardsTranslationPipe()).transform(key);
    return {fixture, component: fixture.componentInstance as any, get, addtoBillboard, search, toast, close, added, addButton, label};
  }

  it('on opening reads the billboard twice and searches products with the term ""', async () => {
    const {get, search} = await setup();
    expect(get).toHaveBeenCalledTimes(2);
    expect(get).toHaveBeenCalledWith('b1');
    expect(search).toHaveBeenCalledWith([{property: 'name', fullText: true, language: 'en_GB', term: ''}], 0, 10, {language: 'en_GB', type: 'product'});
  });

  it('offers the articles by name after the language\'s code, the billboard\'s own ones off', async () => {
    const {component, label} = await setup();
    expect(component.options()).toEqual([
      {id: 'held', label: '[EN] Held', disabled: true},
      {id: 'mug', label: '[EN] Mug', disabled: false},
      {id: 'tasse', label: '[DE] Tasse', disabled: false},
      {id: 'nameless', label: label('missing_name_translation'), disabled: false},
    ]);
  });

  it('a key typed searches with the field\'s text and reads the billboard again; the choice stays', async () => {
    const {component, fixture, search, get} = await setup();
    component.chosen.setValue(['mug']);
    component.search('mug');
    await settle(fixture);
    expect(search).toHaveBeenLastCalledWith([{property: 'name', fullText: true, language: 'en_GB', term: 'mug'}], 0, 10, {language: 'en_GB', type: 'product'});
    expect(get).toHaveBeenCalledTimes(3);
    expect(component.chosen.value).toEqual(['mug']);
  });

  it('"Add" does nothing until an article was chosen; then it works even with all unchosen again', async () => {
    const {component, fixture, addButton, addtoBillboard} = await setup();
    expect(addButton().disabled).toBe(true);
    component.add();
    expect(addtoBillboard).not.toHaveBeenCalled();
    component.chosen.setValue(['mug']);
    component.chosen.setValue([]);
    await settle(fixture);
    expect(addButton().disabled).toBe(false);
  });

  it('"Add" sends the chosen ids, hands back the billboard\'s articles followed by them, clears the choice and stays open', async () => {
    const {component, fixture, addtoBillboard, added, close, toast, search} = await setup();
    component.chosen.setValue(['mug', 'tasse']);
    component.add();
    await component.addPromise();
    await settle(fixture);
    expect(addtoBillboard).toHaveBeenCalledWith('b1', {article: ['mug', 'tasse']});
    expect(added).toEqual([['held', 'mug', 'tasse']]);
    expect(component.chosen.value).toEqual([]);
    expect(component.wasChosen()).toBe(false);
    expect(search).toHaveBeenCalledTimes(2);
    expect(close).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });
});
