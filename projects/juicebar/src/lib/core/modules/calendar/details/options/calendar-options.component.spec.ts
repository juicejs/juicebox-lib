import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {CustomMaterialDateAdapter} from '../../../../shared/services/CustomDatepickerI18n';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CalendarService} from '../../calendar.service';
import {Calendar} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {midnightUtc, optionsUpdate, utcDay} from './calendar-options';
import {CalendarOptionsComponent} from './calendar-options.component';

const TOURS: Calendar = {_id: 'c1', name: 'Guided tours', slotSize: 30, slotVolume: 4, validBefore: 10};

describe('CalendarOptionsComponent', () => {
  async function setup(answer: unknown = {success: true, payload: TOURS}, updateAnswer: unknown = {success: true}) {
    TestBed.configureTestingModule({
      imports: [CalendarOptionsComponent],
      providers: [
        ...provideJuicebarTesting(),
        CalendarTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'c1'})}}}},
      ],
    });
    signInTestUser();
    const service = TestBed.inject(CalendarService);
    const get = vi.spyOn(service, 'get').mockResolvedValue(answer as never);
    const update = vi.spyOn(service, 'update').mockResolvedValue(updateAnswer as never);
    const juicebox = TestBed.inject(JuiceboxService);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const pageHeader = vi.spyOn(juicebox, 'setPageHeader');
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(CalendarOptionsComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const saveButton = () => element.querySelector<HTMLButtonElement>('.options-bar button');
    return {fixture, element, component: fixture.componentInstance as any, get, update, crumb, pageHeader, toast, saveButton};
  }

  it('reads the calendar of the address and shows its fields, the labels with one colon, and the breadcrumb "Calendar" / its name', async () => {
    const {get, component, element, crumb} = await setup();
    expect(get).toHaveBeenCalledWith('c1');
    expect(component.form.getRawValue()).toEqual({
      name: 'Guided tours', slotSize: 30, slotVolume: 4, validBefore: 10, startdate: null, enddate: null,
    });
    const labels = Array.from(element.querySelectorAll('app-label, .field-title'), label => label.textContent!.trim());
    expect(labels).toEqual([
      'Name:', 'Slot Duration in minutes:', 'Allowed number of bookings per timeslot:',
      'Allowed early validation of linked tickets ahead of defined timeslots in minutes:',
      'Enabled - Start date:', 'Enabled - End date:',
    ]);
    expect(crumb).toHaveBeenLastCalledWith({location: 'Calendar', subject: 'Guided tours', link: '/main/calendar'});
  });

  it('a calendar that cannot be read shows no form and sets no header', async () => {
    const {element, crumb} = await setup(false);
    expect(element.querySelector('form')).toBeNull();
    expect(crumb).not.toHaveBeenCalled();
  });

  it('a calendar without `validBefore` shows 15 and saving sends 15; one with 0 shows 0 and sends 0', async () => {
    const {fixture, component, update} = await setup({success: true, payload: {...TOURS, validBefore: null}});
    expect(component.form.controls.validBefore.value).toBe(15);
    component.save();
    await settle(fixture);
    expect(update.mock.lastCall![0]).toEqual({_id: 'c1', name: 'Guided tours', slotSize: 30, slotVolume: 4, validBefore: 15});
    TestBed.resetTestingModule();
    const zero = await setup({success: true, payload: {...TOURS, validBefore: 0}});
    expect(zero.component.form.controls.validBefore.value).toBe(0);
    zero.component.save();
    await settle(zero.fixture);
    expect(zero.update.mock.lastCall![0]['validBefore']).toBe(0);
  });

  it('without `enabled`, both month calendars open on the current month with no day; saving sends no `enabled`, `startdate` or `enddate`', async () => {
    const {fixture, component, element, update} = await setup();
    expect(element.querySelectorAll('app-calendar').length).toBe(2);
    expect(element.querySelector('.app-calendar-day-selected')).toBeNull();
    const today = new Date();
    const month = TestBed.inject(CustomMaterialDateAdapter).getMonthNames('short')[today.getMonth()];
    expect(element.querySelector('.app-calendar-title')!.textContent!.trim()).toBe(`${month} ${today.getFullYear()}`);
    component.save();
    await settle(fixture);
    const sent = update.mock.lastCall![0];
    expect(Object.keys(sent).sort()).toEqual(['_id', 'name', 'slotSize', 'slotVolume', 'validBefore']);
  });

  it('marking 5 December 2026 in the start calendar only sends `enabled.from` as midnight UTC', async () => {
    const {fixture, component, update} = await setup();
    component.form.controls.startdate.setValue({year: 2026, month: 12, day: 5});
    component.save();
    await settle(fixture);
    const sent = update.mock.lastCall![0];
    expect(Object.keys(sent['enabled'])).toEqual(['from']);
    expect(JSON.parse(JSON.stringify(sent))['enabled']).toEqual({from: '2026-12-05T00:00:00.000Z'});
    expect(sent['startdate']).toBeUndefined();
    expect(sent['enddate']).toBeUndefined();
  });

  it('shows the enabled days as they are in UTC, whatever the browser\'s time zone', async () => {
    expect(utcDay('2026-12-05T00:00:00.000Z')).toEqual({year: 2026, month: 12, day: 5});
    expect(utcDay('2026-12-05T23:30:00.000Z')).toEqual({year: 2026, month: 12, day: 5});
    expect(utcDay(null)).toBeNull();
    expect(midnightUtc({year: 2026, month: 12, day: 5}).toISOString()).toBe('2026-12-05T00:00:00.000Z');
    const {element} = await setup({success: true, payload: {...TOURS, enabled: {from: '2026-12-05T00:00:00.000Z'}}});
    const start = element.querySelectorAll('app-calendar')[0];
    expect(start.querySelector('.app-calendar-title')!.textContent).toContain('2026');
    expect(start.querySelector('.app-calendar-day-selected')!.textContent!.trim()).toBe('5');
    expect(element.querySelectorAll('app-calendar')[1].querySelector('.app-calendar-day-selected')).toBeNull();
  });

  it('an emptied name is marked without a message text and switches "Save" off; no slot size keeps it off', async () => {
    const {fixture, element, saveButton} = await setup();
    expect(saveButton()!.disabled).toBe(false);
    const name = element.querySelector<HTMLInputElement>('input[formcontrolname="name"]')!;
    name.value = '';
    name.dispatchEvent(new Event('input'));
    name.dispatchEvent(new Event('blur'));
    await settle(fixture);
    expect(name.classList).toContain('ng-invalid');
    expect(name.classList).toContain('ng-touched');
    expect(element.querySelector('app-error')).toBeNull();
    expect(saveButton()!.disabled).toBe(true);
    TestBed.resetTestingModule();
    const noSlot = await setup({success: true, payload: {...TOURS, slotSize: undefined}});
    expect(noSlot.saveButton()!.disabled).toBe(true);
  });

  it('an emptied early validation is sent as null', () => {
    expect(optionsUpdate('c1', {name: 'A', slotSize: 30, slotVolume: '4', validBefore: null, startdate: null, enddate: null}))
      .toEqual({_id: 'c1', name: 'A', slotSize: 30, slotVolume: 4, validBefore: null});
  });

  it('"Save" spins while `update` runs; after it no notice shows and nothing is read again', async () => {
    let answer!: (result: unknown) => void;
    const {fixture, component, get, update, toast, saveButton} = await setup();
    update.mockImplementation(() => new Promise(resolve => answer = resolve));
    saveButton()!.click();
    await settle(fixture);
    expect(saveButton()!.disabled).toBe(true);
    component.save();
    expect(update).toHaveBeenCalledTimes(1);
    answer({success: true});
    await settle(fixture);
    expect(saveButton()!.disabled).toBe(false);
    expect(get).toHaveBeenCalledTimes(1);
    expect(toast).not.toHaveBeenCalled();
  });

  it('a rename accepted shows the new name in both headers; refused, both keep the name read', async () => {
    const {fixture, component, crumb, pageHeader} = await setup();
    component.form.controls.name.setValue('Tours');
    component.save();
    await settle(fixture);
    expect(crumb).toHaveBeenLastCalledWith({location: 'Calendar', subject: 'Tours', link: '/main/calendar'});
    expect(pageHeader).toHaveBeenLastCalledWith({scope: '/main/calendar/details/c1', title: 'Tours'});

    TestBed.resetTestingModule();
    const refused = await setup(undefined, false);
    refused.component.form.controls.name.setValue('Tours');
    refused.component.save();
    await settle(refused.fixture);
    expect(refused.crumb).toHaveBeenLastCalledWith({location: 'Calendar', subject: 'Guided tours', link: '/main/calendar'});
    expect(refused.pageHeader).not.toHaveBeenCalled();
  });
});
