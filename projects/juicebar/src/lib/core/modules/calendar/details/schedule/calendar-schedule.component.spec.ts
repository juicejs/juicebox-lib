import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of, Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CalendarService} from '../../calendar.service';
import {Calendar} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {CalendarScheduleComponent} from './calendar-schedule.component';
import {TimeDialogComponent} from './time-dialog.component';

describe('CalendarScheduleComponent', () => {
  const MORNING = {from: '08:00', to: '12:00', size: 30, volume: 2};
  const AFTERNOON = {from: '14:00', to: '18:00', size: 0};
  const CALENDAR: Calendar = {_id: 'cal1', name: 'Guides', zone: 'Europe/Berlin', availability: {monday: [MORNING, AFTERNOON]}};

  interface Options {
    answer?: unknown;
    calendarId?: string;
  }

  async function setup({answer = {success: true, payload: CALENDAR}, calendarId}: Options = {}) {
    TestBed.configureTestingModule({
      imports: [CalendarScheduleComponent],
      providers: [
        ...provideJuicebarTesting(),
        CalendarTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'cal1'})}, paramMap: of(convertToParamMap({id: 'cal1'}))}}},
      ],
    });
    signInTestUser();
    const calendars = TestBed.inject(CalendarService);
    const get = vi.spyOn(calendars, 'get').mockImplementation(async () => structuredClone(answer) as never);
    let answerUpdate!: (value: unknown) => void;
    const update = vi.spyOn(calendars, 'update')
      .mockImplementation(() => new Promise(resolve => answerUpdate = resolve) as never);
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const header = vi.spyOn(juicebox, 'setTitleAndBreadcrumps');
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const closed = new Subject<boolean | undefined>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({closed} as never);
    const fixture = TestBed.createComponent(CalendarScheduleComponent);
    if (calendarId) fixture.componentRef.setInput('calendarId', calendarId);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => TestBed.inject(CalendarTranslationPipe).transform(key);
    const day = (index: number) => element.querySelectorAll<HTMLElement>('.day')[index];
    const values = (index: number) => Array.from(day(index).querySelectorAll('.entry-value')).map(value => value.textContent!.trim());
    const busyButtons = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.schedule-toolbar button, .entry-actions button'));
    return {
      fixture, component: fixture.componentInstance as any, element, get, update, toast, header, crumb, open, closed, label, day,
      values, busyButtons, answer: (value: unknown) => answerUpdate(value),
    };
  }

  it('reads the calendar of the address and sets the breadcrumb "Calendar" / "Guides"; no "@profile" header', async () => {
    const {get, header, crumb, label} = await setup();
    expect(get).toHaveBeenCalledWith('cal1');
    expect(header).not.toHaveBeenCalled();
    expect(crumb).toHaveBeenCalledTimes(1);
    expect(crumb).toHaveBeenCalledWith({location: label('calendar'), subject: 'Guides', link: '/main/calendar'});
  });

  it('shows Monday to Sunday, each with its times, "S:" and "V:" where set and not 0, a pencil, a bin and "Add"', async () => {
    const {element, label, values, day} = await setup();
    expect(Array.from(element.querySelectorAll('.day-name')).map(name => name.textContent))
      .toEqual(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(key => label(key)));
    expect(values(0)).toEqual(['08:00', '12:00', `${label('slot_size_short')} 30`, `${label('slot_volume_short')} 2`, '14:00', '18:00']);
    expect(day(0).querySelectorAll('.entry-actions button').length).toBe(4);
    expect(element.querySelectorAll('.add-button').length).toBe(7);
  });

  it('where the calendar cannot be read, no header is set and every day shows only "Add"', async () => {
    const {element, header, crumb} = await setup({answer: {success: false}});
    expect(header).not.toHaveBeenCalled();
    expect(crumb).not.toHaveBeenCalled();
    expect(element.querySelectorAll('.entry').length).toBe(0);
    expect(element.querySelectorAll('.add-button').length).toBe(7);
  });

  it('placed in a project\'s page with `calendarId`, it reads that calendar instead of the address\'s', async () => {
    const {get} = await setup({calendarId: 'c1'});
    expect(get).toHaveBeenCalledWith('c1');
    expect(get).not.toHaveBeenCalledWith('cal1');
  });

  it('the bin asks nothing, sends the time as listed, spins every button but "Add", and takes the time off on a success', async () => {
    const {component, fixture, update, answer, values, busyButtons, element, toast, get} = await setup();
    const removal = component.removeTime('monday', component.days()[0].times[0].time);
    await settle(fixture);
    expect(update).toHaveBeenCalledWith({_id: 'cal1', removeTime: MORNING, weekday: 'monday'});
    expect(busyButtons().every(button => button.disabled && button.classList.contains('app-button-loading'))).toBe(true);
    expect(Array.from(element.querySelectorAll<HTMLButtonElement>('.add-button')).some(button => button.disabled)).toBe(false);
    answer({success: true});
    await removal;
    await settle(fixture);
    expect(values(0)).toEqual(['14:00', '18:00']);
    expect(busyButtons().some(button => button.disabled)).toBe(false);
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('a removal that is not a success leaves the time listed', async () => {
    const {component, fixture, answer, values, toast} = await setup();
    const removal = component.removeTime('monday', component.days()[0].times[0].time);
    answer({success: false});
    await removal;
    await settle(fixture);
    expect(values(0)).toContain('08:00');
    expect(toast).not.toHaveBeenCalled();
  });

  it('"Add" and the pencil open the time dialog for the day; however it closes, the calendar is read again', async () => {
    const {component, open, closed, get, fixture} = await setup();
    component.openTime('tuesday');
    expect(open).toHaveBeenCalledWith(TimeDialogComponent, {data: {calendarId: 'cal1', weekday: 'tuesday', time: undefined}});
    component.openTime('monday', component.days()[0].times[0].time);
    expect(open.mock.calls[1][1]).toEqual({data: {calendarId: 'cal1', weekday: 'monday', time: MORNING}});
    closed.next(undefined);
    await settle(fixture);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('"Save" sends the calendar as read, without the times removed since; no notice, nothing read again', async () => {
    const {component, fixture, update, answer, toast, get} = await setup();
    const removal = component.removeTime('monday', component.days()[0].times[1].time);
    answer({success: true});
    await removal;
    const saving = component.save();
    await settle(fixture);
    expect(update).toHaveBeenLastCalledWith({...CALENDAR, availability: {monday: [MORNING]}});
    answer({success: false});
    await saving;
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('another calendar given by the project\'s page is read and shown', async () => {
    const {fixture, get} = await setup({calendarId: 'cal1'});
    get.mockImplementation(async () => ({success: true, payload: {_id: 'cal2', name: 'Workshops', availability: {}}}) as never);
    fixture.componentRef.setInput('calendarId', 'cal2');
    await settle(fixture);
    expect(get).toHaveBeenLastCalledWith('cal2');
  });

  it('a removal answered after a re-read still takes the time off, matched by its values', async () => {
    const {fixture, component, closed, answer, values} = await setup();
    const removing = component.removeTime('monday', MORNING);
    // The dialog closes meanwhile: the calendar is read again, its times new objects
    component.openTime('monday');
    closed.next(true);
    await settle(fixture);
    answer({success: true});
    await removing;
    await settle(fixture);
    expect(values(0).join(' ')).not.toContain('08:00');
  });
});
