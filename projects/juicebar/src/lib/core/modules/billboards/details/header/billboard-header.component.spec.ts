import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../../categories/categories.service';
import {BillboardsService} from '../../billboards.service';
import {Billboard, BillboardHeaderComponent} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {BillboardHeaderComponent as HeaderPage} from './billboard-header.component';

const HOME: BillboardHeaderComponent = {name: 'home', label: {en_GB: 'Home', de_DE: 'Home'}};

describe('BillboardHeaderComponent', () => {
  // The labels this group adds, until they are merged into the dictionary

  async function setup(parts: BillboardHeaderComponent[] | null = [HOME]) {
    TestBed.configureTestingModule({
      imports: [HeaderPage],
      providers: [
        ...provideJuicebarTesting(),
        BillboardsTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'b1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    const service = TestBed.inject(BillboardsService);
    const billboard: Billboard = {_id: 'b1', title: {en_GB: 'Market'}, attributes: {headerComponents: parts ?? []}};
    const get = vi.spyOn(service, 'get').mockResolvedValue(parts ? {success: true, payload: billboard} : {success: false});
    const updateBillboard = vi.spyOn(service, 'updateBillboard').mockResolvedValue({success: true});
    const categories = vi.spyOn(TestBed.inject(CategoriesService), 'fetch').mockResolvedValue({success: true, payload: {count: 2, items: [
      {_id: 'c1', name: 'Food'},
      {_id: 'c2', name: 'Drinks', parent_id: 'c1'},
    ]}});
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(HeaderPage);
    fixture.autoDetectChanges();
    await settle(fixture, 5);
    const component = fixture.componentInstance as any;
    const element = fixture.nativeElement as HTMLElement;
    const saveButton = () => element.querySelector<HTMLButtonElement>('.form-actions button')!;
    return {fixture, component, element, get, updateBillboard, categories, toast, crumb, saveButton};
  }

  it('reads the billboard, then the first 100 categories without a filter, and offers those without a parent', async () => {
    const {get, categories, component, crumb} = await setup();
    expect(get).toHaveBeenCalledWith('b1', {});
    expect(categories).toHaveBeenCalledWith([], 0, 100, {filters: {}});
    expect(component.categoryOptions()).toEqual([{id: 'c1', name: 'Food'}]);
    expect(crumb).toHaveBeenCalledWith({location: 'Billboards', subject: 'Market', link: '/main/billboards'});
  });

  it('with only Home: Home read-only without a checkbox, the others unticked with their English labels', async () => {
    const {component, element} = await setup();
    const rows = component.rows();
    expect(rows.map((row: any) => [row.label, row.readOnly, row.checkable, row.checked])).toEqual([
      ['Home', true, false, true],
      ['Articles', false, true, false],
      ['Offers', false, true, false],
      ['Categories', false, true, false],
      ['About us', true, true, false],
    ]);
    expect(element.querySelectorAll('app-checkbox').length).toBe(4);
    const text = element.textContent ?? '';
    for (const heading of ['Headers', 'Types', 'Categories']) expect(text).toContain(heading);
    expect(element.querySelector<HTMLInputElement>('input[appInput]')!.placeholder).toBe('Header Component');
  });

  it('shows the billboard\'s own part in its row, ticked, with its type', async () => {
    const {component} = await setup([HOME, {name: 'second', label: {en_GB: 'Deals'}, type: 'Offers'}]);
    const row = component.rows()[2];
    expect([row.label, row.checked, row.type]).toEqual(['Deals', true, 'Offers']);
  });

  it('adds Home, with its link, to a billboard without one', async () => {
    const {component, updateBillboard} = await setup([]);
    await component.save();
    expect(updateBillboard).toHaveBeenCalledWith('b1', {'attributes.headerComponents': [
      {name: 'home', label: {en_GB: 'Home', de_DE: 'Home'}, type: {label: 'Home', link: '/home'}, selected: true},
    ]});
  });

  it('ticking Articles without a type turns "Save" off; choosing a type turns it on', async () => {
    const {component, fixture, saveButton} = await setup();
    expect(saveButton().disabled).toBe(false);
    component.toggle(1);
    await settle(fixture);
    expect(saveButton().disabled).toBe(true);
    component.setType(1, 'Articles');
    await settle(fixture);
    expect(saveButton().disabled).toBe(false);
  });

  it('a renamed, ticked part with its type and category is sent after the parts kept', async () => {
    const {component, updateBillboard, toast} = await setup();
    component.setLabel(1, 'Shop');
    component.toggle(1);
    component.setType(1, 'Articles');
    component.setCategory(1, 'c1');
    await component.save();
    expect(updateBillboard).toHaveBeenCalledWith('b1', {'attributes.headerComponents': [
      {...HOME, selected: true},
      {name: 'first', label: {en_GB: 'Shop', de_DE: 'Articles'}, selected: true, type: 'Articles', category: 'c1'},
    ]});
    expect(toast).not.toHaveBeenCalled();
  });

  it('unticking a kept part sends the parts without it; parts of other names are sent as they are', async () => {
    const other = {name: 'extra', label: {en_GB: 'Extra'}, type: 'Offers'};
    const {component, updateBillboard} = await setup([HOME, {name: 'second', label: {en_GB: 'Deals'}, type: 'Offers'}, other]);
    component.toggle(2);
    await component.save();
    expect(updateBillboard).toHaveBeenCalledWith('b1', {'attributes.headerComponents': [{...HOME, selected: true}, other]});
  });

  it('leaving after a change asks until a save the backend accepted; a refused save shows the error', async () => {
    const {component, updateBillboard, toast, get} = await setup();
    expect(component.hasUnsavedChanges()).toBe(false);
    component.setLabel(1, 'Shop');
    expect(component.hasUnsavedChanges()).toBe(true);
    updateBillboard.mockResolvedValueOnce({success: false, error: 'not_allowed'});
    await component.save();
    expect(toast).toHaveBeenCalledWith('error', 'Error', 'not_allowed');
    expect(component.hasUnsavedChanges()).toBe(true);
    expect(component.saving()).toBe(false);
    await component.save();
    expect(component.hasUnsavedChanges()).toBe(false);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('a failed call stops the spinner and shows an error', async () => {
    const {component, updateBillboard, toast} = await setup();
    updateBillboard.mockRejectedValue(new Error('offline'));
    await component.save();
    expect(component.saving()).toBe(false);
    expect(toast).toHaveBeenCalledWith('error', 'Error', undefined);
  });

  it('a billboard that cannot be read shows the five parts unticked, no categories and no breadcrumb', async () => {
    const {component, categories, crumb} = await setup(null);
    expect(component.rows().map((row: any) => row.checked)).toEqual([false, false, false, false, false]);
    expect(categories).not.toHaveBeenCalled();
    expect(crumb).not.toHaveBeenCalled();
  });
});
