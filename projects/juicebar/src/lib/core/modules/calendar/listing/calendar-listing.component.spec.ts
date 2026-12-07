import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../ui-components';
import {ConfirmationDialogComponent} from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {CalendarService} from '../calendar.service';
import {Calendar} from '../calendar.types';
import {CalendarCreateDialogComponent, CLOSED_OUTSIDE} from '../create/calendar-create-dialog.component';
import {CalendarTranslationPipe} from '../i18n/calendar.translation';
import {CalendarListingComponent} from './calendar-listing.component';

const TOURS: Calendar = {_id: 'c1', name: 'Guided tours'};

describe('CalendarListingComponent', () => {
  async function setup(calendars: Calendar[] = [TOURS], count?: number) {
    TestBed.configureTestingModule({
      imports: [CalendarListingComponent],
      providers: [...provideJuicebarTesting(), provideRouter([{path: '**', children: []}]), CalendarTranslationPipe],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    const service = TestBed.inject(CalendarService);
    const fetch = vi.spyOn(service, 'fetch')
      .mockImplementation(async () => ({success: true, payload: {items: calendars, count: count ?? calendars.length}}));
    const remove = vi.spyOn(service, 'delete').mockResolvedValue({success: true});
    const navigation = vi.spyOn(juicebox, 'navigationEvent');
    const actionButtons = vi.spyOn(juicebox, 'setActionButtons');
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const closed = new Subject<unknown>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockImplementation(() => ({closed}) as never);
    await TestBed.inject(Router).navigateByUrl('/main/calendar');
    const fixture = TestBed.createComponent(CalendarListingComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => TestBed.inject(CalendarTranslationPipe).transform(key);
    return {fixture, element, component: fixture.componentInstance as any, fetch, remove, navigation, actionButtons, toast, open, closed, label};
  }

  it('reads the first page of 10 with `{}` under "Calendar" and "Calendar Listing", without a link', async () => {
    const {fetch, navigation, element, label} = await setup();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenLastCalledWith(0, 10, {});
    expect(navigation).toHaveBeenCalledWith({location: label('calendar'), subject: label('calendar_listing'), link: ''});
    expect(label('calendar')).toBe('Calendar');
    expect(element.textContent).toContain('Guided tours');
  });

  it('has the columns Name and Action, neither sorting, and the page sizes 10, 20, 30 and 50 with 10 marked', async () => {
    const {component, element, label} = await setup();
    expect(component.columns.map((column: any) => [column.label, !!column.sortable])).toEqual([[label('name'), false], [label('action'), false]]);
    expect((component as any).pageSizes).toEqual([10, 20, 30, 50]);
    expect(component.pageSize()).toBe(10);
    expect(element.querySelector('app-data-table')).toBeTruthy();
  });

  it('an empty answer shows "No data to display"', async () => {
    const {element} = await setup([]);
    expect(element.textContent).toContain('No data to display');
  });

  it('the page size 20 reads the first page with 20', async () => {
    const {fixture, component, fetch} = await setup([TOURS], 100);
    component.onPage({pageIndex: 2, pageSize: 10, length: 100});
    expect(fetch).toHaveBeenLastCalledWith(2, 10, {});
    component.onPage({pageIndex: 2, pageSize: 20, length: 100});
    expect(fetch).toHaveBeenLastCalledWith(0, 20, {});
    await settle(fixture);
    component.onPage({pageIndex: 3, pageSize: 20, length: 100});
    expect(fetch).toHaveBeenLastCalledWith(3, 20, {});
  });

  it('where the count shrinks below the page shown, reads the last page', async () => {
    const {fixture, component, fetch} = await setup();
    fetch.mockImplementation(async (page: number) => ({success: true, payload: {items: page === 1 ? [TOURS] : [], count: 11}}));
    component.onPage({pageIndex: 3, pageSize: 10, length: 40});
    await settle(fixture);
    expect(fetch).toHaveBeenLastCalledWith(1, 10, {});
    expect(component.page()).toBe(2);
  });

  it('a refusal leaves the listing as it was', async () => {
    const {fixture, component, fetch} = await setup();
    fetch.mockResolvedValue(false as never);
    component.onPage({pageIndex: 1, pageSize: 10, length: 20});
    await settle(fixture);
    expect(component.rows()).toEqual([TOURS]);
  });

  it('a click on a calendar opens it; a click on its bin does not', async () => {
    const {element, component, open} = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    component.open(TOURS);
    expect(navigate).toHaveBeenCalledWith(['/main/calendar/details', 'c1']);
    navigate.mockClear();
    element.querySelector<HTMLButtonElement>('.dt-row-actions button')!.click();
    expect(open).toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('the bin asks "… Delete Calendar?"; Cancel deletes nothing; Ok deletes and reads the page with the size chosen', async () => {
    const {fixture, component, open, closed, remove, fetch, toast, label} = await setup([TOURS], 60);
    component.onPage({pageIndex: 0, pageSize: 20, length: 60});
    component.onPage({pageIndex: 1, pageSize: 20, length: 60});
    await settle(fixture);
    component.delete(TOURS);
    expect(open.mock.lastCall![0]).toBe(ConfirmationDialogComponent);
    expect(open.mock.lastCall![1]).toEqual({data: {action: label('delete'), subject: label('calendar'), destructive: true}});
    closed.next(false);
    closed.next(undefined);
    expect(remove).not.toHaveBeenCalled();
    fetch.mockClear();
    remove.mockResolvedValue(false as never);
    closed.next(true);
    await settle(fixture);
    expect(remove).toHaveBeenCalledWith('c1');
    expect(fetch).toHaveBeenLastCalledWith(1, 20, {});
    expect(toast).not.toHaveBeenCalled();
  });

  it('"Create" is on for every staff member; the dialog closed by a button or × reads the page again, Escape reads nothing', async () => {
    const {fixture, component, actionButtons, open, closed, fetch, label} = await setup([TOURS], 60);
    await settle(fixture);
    const [button] = actionButtons.mock.lastCall![0];
    expect(button.title).toBe(label('create'));
    expect(button.permissions).toBeUndefined();
    component.onPage({pageIndex: 0, pageSize: 20, length: 60});
    component.onPage({pageIndex: 1, pageSize: 20, length: 60});
    await settle(fixture);
    button.callback!();
    expect(open.mock.lastCall![0]).toBe(CalendarCreateDialogComponent);
    fetch.mockClear();
    closed.next(CLOSED_OUTSIDE);
    expect(fetch).not.toHaveBeenCalled();
    closed.next(true);
    closed.next(false);
    closed.next(undefined);
    expect(fetch.mock.calls).toEqual([[1, 20, {}], [1, 20, {}], [1, 20, {}]]);
  });
});
