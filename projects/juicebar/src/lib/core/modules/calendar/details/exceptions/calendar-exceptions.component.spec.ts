import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, ParamMap} from '@angular/router';
import {BehaviorSubject, Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {ConfirmationDialogComponent} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CalendarService} from '../../calendar.service';
import {Calendar, CalendarException} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {CalendarExceptionsComponent, exceptionRow} from './calendar-exceptions.component';
import {CLOSED_OUTSIDE, ExceptionDialogComponent} from './exception-dialog.component';

describe('CalendarExceptionsComponent', () => {
  /** An exception on a day of January 2027, at 10:00 in the browser's time zone */
  const onDay = (day: number): CalendarException => ({
    date: new Date(2027, 0, day, 10).toISOString(),
    time: {from: '10:00', to: '12:00'},
    description: `Day ${day}`,
  });
  /** Twelve exceptions in mixed order */
  const TWELVE = [7, 3, 12, 1, 9, 5, 11, 2, 8, 4, 10, 6].map(onDay);
  const calendarWith = (exceptions?: CalendarException[]): Calendar => ({_id: 'cal1', name: 'Guides', exceptions});

  async function setup(answer: unknown = {success: true, payload: calendarWith(TWELVE)}, routeId = 'cal1') {
    const paramMap = new BehaviorSubject<ParamMap>(convertToParamMap({id: routeId}));
    const parent = {snapshot: {paramMap: paramMap.value}, paramMap};
    /** The project's page shows another calendar while the tab stays */
    const showCalendar = (id: string) => {
      parent.snapshot = {paramMap: convertToParamMap({id})};
      paramMap.next(parent.snapshot.paramMap);
    };
    TestBed.configureTestingModule({
      imports: [CalendarExceptionsComponent],
      providers: [
        ...provideJuicebarTesting(),
        CalendarTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent}},
      ],
    });
    signInTestUser();
    const calendars = TestBed.inject(CalendarService);
    const get = vi.spyOn(calendars, 'get').mockImplementation(async () => structuredClone(answer) as never);
    const update = vi.spyOn(calendars, 'update').mockResolvedValue({success: true});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const header = vi.spyOn(juicebox, 'setTitleAndBreadcrumps');
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    let closed = new Subject<unknown>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockImplementation(() => {
      closed = new Subject<unknown>();
      return {closed} as never;
    });
    const fixture = TestBed.createComponent(CalendarExceptionsComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const label = (key: string) => TestBed.inject(CalendarTranslationPipe).transform(key);
    const descriptions = () => component.rows().map((row: {description: string}) => row.description);
    const pages = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.pager-num')).map(page => page.textContent!.trim());
    const arrows = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.pager-arrow'));
    const close = async (result: unknown) => {
      closed.next(result);
      closed.complete();
      await settle(fixture);
    };
    return {fixture, component, element, get, update, toast, header, crumb, open, close, label, descriptions, pages, arrows, showCalendar};
  }

  it('reads the calendar of the parent route\'s `:id` and sets the breadcrumb "Calendar" / "Guides"; no "@profile" header', async () => {
    const {get, header, crumb, label} = await setup();
    expect(get).toHaveBeenCalledWith('cal1');
    expect(header).not.toHaveBeenCalled();
    expect(crumb).toHaveBeenCalledTimes(1);
    expect(crumb).toHaveBeenCalledWith({location: label('calendar'), subject: 'Guides', link: '/main/calendar'});
  });

  it('under a project\'s page whose `:id` is c1, it reads c1', async () => {
    const {get} = await setup(undefined, 'c1');
    expect(get).toHaveBeenCalledWith('c1');
  });

  it('lists the ten earliest of twelve exceptions by date; the pagination shows pages 1 and 2, "previous" off', async () => {
    const {descriptions, pages, arrows, component, label} = await setup();
    expect(descriptions()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(day => `Day ${day}`));
    expect(pages()).toEqual(['1', '2']);
    expect(arrows()[0].disabled).toBe(true);
    expect(arrows()[1].disabled).toBe(false);
    expect(component.columns.map((column: {label: string}) => column.label))
      .toEqual(['date', 'time_from', 'time_to', 'description', 'actions'].map(key => label(key)));
    expect(component.columns.some((column: {sortable?: boolean}) => column.sortable)).toBe(false);
  });

  it('a row shows the day as dd.MM.yyyy, its times as written and its description', () => {
    expect(exceptionRow({date: new Date(2026, 11, 24, 10).toISOString(), time: {from: '10:00', to: '12:00'}, description: 'Closed'}))
      .toEqual(expect.objectContaining({date: '24.12.2026', from: '10:00', to: '12:00', description: 'Closed'}));
    expect(exceptionRow({date: new Date(2026, 0, 5)})).toEqual(expect.objectContaining({date: '05.01.2026', from: '', to: '', description: ''}));
  });

  it('a calendar without exceptions says "No data to display", both arrows off', async () => {
    const {element, arrows, label} = await setup({success: true, payload: calendarWith(undefined)});
    expect(element.textContent).toContain(label('no_data_to_display'));
    expect(arrows().length).toBe(2);
    expect(arrows().every(arrow => arrow.disabled)).toBe(true);
  });

  it('where the calendar cannot be read, no header is set, the table says "No data to display" and no pagination shows', async () => {
    const {element, header, crumb, arrows, label} = await setup({success: false});
    expect(header).not.toHaveBeenCalled();
    expect(crumb).not.toHaveBeenCalled();
    expect(element.textContent).toContain(label('no_data_to_display'));
    expect(arrows().length).toBe(0);
  });

  it('the bin asks "Delete Schedule exception?"; "Ok" sends the exception at 00:00 UTC of its day, shows "success", reads again', async () => {
    const {component, open, close, update, toast, get, label} = await setup();
    const row = component.rows()[0];
    component.delete(row);
    expect(open).toHaveBeenCalledWith(ConfirmationDialogComponent, {
      data: {action: label('delete'), subject: label('schedule_exception'), destructive: true},
    });
    await close(true);
    expect(update).toHaveBeenCalledWith({
      _id: 'cal1',
      exceptionToDelete: {date: new Date(Date.UTC(2027, 0, 1)), time: {from: '10:00', to: '12:00'}, description: 'Day 1'},
    });
    expect(toast).toHaveBeenCalledWith('success', label('success_as_written'));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('a delete that is not a success shows nothing and reads nothing again', async () => {
    const {component, close, update, toast, get} = await setup();
    update.mockResolvedValue({success: false});
    component.delete(component.rows()[0]);
    await close(true);
    expect(update).toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('where no answer comes to "Ok", the calendar is read again', async () => {
    const {component, close, update, toast, get} = await setup();
    update.mockRejectedValue(new Error('500'));
    component.delete(component.rows()[0]);
    await close(true);
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('"Cancel", the ×, a click outside or Escape on the question delete nothing and read the calendar again', async () => {
    const {component, close, update, get} = await setup();
    component.delete(component.rows()[0]);
    await close(false);
    component.delete(component.rows()[0]);
    await close(undefined);
    expect(update).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('after a read again the table and the pagination are both back on the first page', async () => {
    const {component, element, fixture, close, descriptions} = await setup();
    element.querySelectorAll<HTMLButtonElement>('.pager-num')[1].click();
    await settle(fixture);
    expect(descriptions()).toEqual(['Day 11', 'Day 12']);
    component.delete(component.rows()[0]);
    await close(true);
    expect(descriptions()[0]).toBe('Day 1');
    const current = element.querySelector('.pager-num[aria-current="page"]');
    expect(current!.textContent!.trim()).toBe('1');
  });

  it('"Add exception" opens its dialog; the calendar is read again after it closes, except by a click outside or Escape', async () => {
    const {component, open, close, get} = await setup();
    component.addException();
    expect(open).toHaveBeenCalledWith(ExceptionDialogComponent, {data: {calendarId: 'cal1'}});
    await close(CLOSED_OUTSIDE);
    expect(get).toHaveBeenCalledTimes(1);
    component.addException();
    await close(false);
    expect(get).toHaveBeenCalledTimes(2);
    component.addException();
    await close(true);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('another calendar in the address while the tab stays shows that calendar, on its first page', async () => {
    const {fixture, component, get, showCalendar} = await setup();
    component.onPage({pageIndex: 1, pageSize: 10, length: 12});
    get.mockImplementation(async () => ({success: true, payload: {_id: 'cal2', name: 'Workshops', exceptions: [onDay(20)]}}) as never);
    showCalendar('cal2');
    await settle(fixture);
    expect(get).toHaveBeenLastCalledWith('cal2');
    expect(component.rows().length).toBe(1);
    expect(component.pageIndex()).toBe(0);
  });
});
