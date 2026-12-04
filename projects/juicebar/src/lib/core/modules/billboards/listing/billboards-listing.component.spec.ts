import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../ui-components';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {BillboardsService} from '../billboards.service';
import {Billboard} from '../billboards.types';
import {BillboardsTranslationPipe} from '../i18n/billboards.translation';
import {billboardRow} from './billboard-rows';
import {BillboardsListingComponent} from './billboards-listing.component';

const MARKET: Billboard = {_id: 'b1', title: {en_GB: 'Market'}};

describe('BillboardsListingComponent', () => {
  // The labels this group adds, until they are merged into the dictionary

  async function setup(billboards: Billboard[] = [MARKET], count?: number) {
    TestBed.configureTestingModule({
      imports: [BillboardsListingComponent],
      providers: [...provideJuicebarTesting(), provideRouter([{path: '**', children: []}]), BillboardsTranslationPipe],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    const service = TestBed.inject(BillboardsService);
    const fetchBillboards = vi.spyOn(service, 'fetchBillboards')
      .mockImplementation(async () => ({billboards, count: count ?? billboards.length}));
    const removeBillboard = vi.spyOn(service, 'removeBillboard').mockResolvedValue({success: true});
    const navigation = vi.spyOn(juicebox, 'navigationEvent');
    const actionButtons = vi.spyOn(juicebox, 'setActionButtons');
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const confirmed = new Subject<boolean>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockImplementation(() => ({closed: confirmed}) as never);
    await TestBed.inject(Router).navigateByUrl('/main/billboards');
    const fixture = TestBed.createComponent(BillboardsListingComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    return {
      fixture, element, component: fixture.componentInstance as any, fetchBillboards, removeBillboard, navigation,
      actionButtons, toast, open, confirmed,
    };
  }

  it('reads the first page of 10 without a sort, under "Billboards" and "List of all billboards" without a link', async () => {
    const {fetchBillboards, navigation, element} = await setup();
    expect(fetchBillboards).toHaveBeenCalledTimes(1);
    expect(fetchBillboards).toHaveBeenLastCalledWith(0, 10, {});
    expect(navigation).toHaveBeenCalledWith({location: 'Billboards', subject: 'List of all billboards', link: null});
    expect(element.textContent).toContain('[EN]');
    expect(element.textContent).toContain('Market');
  });

  it('shows the title with its language\'s code, also in another language; "Missing name translation" for none', () => {
    expect(billboardRow(MARKET, 'en_GB', 'Missing').titleLabel).toBe('[EN] Market');
    expect(billboardRow(MARKET, 'de_DE', 'Missing').titleLabel).toBe('[EN] Market');
    expect(billboardRow({_id: 'b2', title: {de_DE: 'Markt', en_GB: 'Market'}}, 'de_DE', 'Missing').titleLabel).toBe('[DE] Markt');
    expect(billboardRow({_id: 'b3', title: {}}, 'en_GB', 'Missing name translation').titleLabel).toBe('Missing name translation');
    expect(billboardRow({_id: 'b4'}, 'en_GB', 'Missing').titleLabel).toBe('');
  });

  it('has the columns Title, which sorts, and Actions, which does not', async () => {
    const {component} = await setup();
    expect(component.columns.map((column: any) => [column.label, !!column.sortable])).toEqual([['Title', true], ['Actions', false]]);
  });

  it('"Add new" opens the create page for every staff member', async () => {
    const {actionButtons} = await setup();
    const [button] = actionButtons.mock.lastCall![0];
    expect(button.title).toBe('Add new');
    expect(button.permissions).toBeUndefined();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    button.callback();
    expect(navigate).toHaveBeenCalledWith('/main/billboards/billboard-wizard');
  });

  it('choosing the page size 20 reads the first page with 20', async () => {
    const {component, fetchBillboards} = await setup();
    component.page.set(3);
    component.onPage({pageIndex: 2, pageSize: 20, length: 60});
    expect(fetchBillboards).toHaveBeenLastCalledWith(0, 20, {});
  });

  it('sorting "Title" reads the page it is on with the sort, and keeps sending it', async () => {
    const {component, fetchBillboards} = await setup([MARKET], 40);
    component.page.set(2);
    component.onSort({prop: 'title', dir: 'asc'});
    expect(fetchBillboards).toHaveBeenLastCalledWith(1, 10, {sort: {prop: 'title', dir: 'asc'}});
    component.onSort({prop: 'title', dir: 'desc'});
    expect(fetchBillboards).toHaveBeenLastCalledWith(1, 10, {sort: {prop: 'title', dir: 'desc'}});
    component.onPage({pageIndex: 2, pageSize: 10, length: 40});
    expect(fetchBillboards).toHaveBeenLastCalledWith(2, 10, {sort: {prop: 'title', dir: 'desc'}});
  });

  it('where the count shrinks below the page shown, reads the last page', async () => {
    const {fixture, component, fetchBillboards} = await setup();
    fetchBillboards.mockImplementation(async (page: number) => ({billboards: page === 1 ? [MARKET] : [], count: 11}));
    component.onPage({pageIndex: 3, pageSize: 10, length: 40});
    await settle(fixture);
    expect(fetchBillboards).toHaveBeenLastCalledWith(1, 10, {});
    expect(component.page()).toBe(2);
  });

  it('a click on a billboard opens its Details tab', async () => {
    const {component} = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.open(component.rows()[0]);
    expect(navigate).toHaveBeenCalledWith(['/main/billboards/details', 'b1', 'details-billboards']);
  });

  it('the delete button does not open the billboard', async () => {
    const {element, component, open} = await setup();
    const opened = vi.spyOn(component, 'open');
    element.querySelector<HTMLButtonElement>('.dt-row-actions button')!.click();
    expect(open).toHaveBeenCalled();
    expect(opened).not.toHaveBeenCalled();
  });

  it('"Delete billboard?" Cancel deletes nothing; OK deletes and reads the page again with the sort, without a notice', async () => {
    const {component, open, confirmed, removeBillboard, fetchBillboards, toast} = await setup([MARKET], 40);
    component.page.set(2);
    component.onSort({prop: 'title', dir: 'desc'});
    component.delete(component.rows()[0]);
    expect(open.mock.lastCall![1]).toEqual({data: {completeMessage: 'Delete billboard?', excludeQuestionMark: true, destructive: true}});
    confirmed.next(false);
    expect(removeBillboard).not.toHaveBeenCalled();
    fetchBillboards.mockClear();
    removeBillboard.mockResolvedValue(false as never);
    confirmed.next(true);
    await new Promise(resolve => setTimeout(resolve));
    expect(removeBillboard).toHaveBeenCalledWith('b1');
    expect(fetchBillboards).toHaveBeenLastCalledWith(1, 10, {sort: {prop: 'title', dir: 'desc'}});
    expect(toast).not.toHaveBeenCalled();
  });
});
