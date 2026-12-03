import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {of, Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {ConfirmationDialogComponent} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Article} from '../../../articles/articles.types';
import {ARTICLE_DIALOG_CONTEXT} from '../article-dialog-tab';
import {OfferArticleCallsService} from '../offer-article-calls.service';
import {AddScheduleExceptionDialogComponent, exceptionToSend} from './add-schedule-exception-dialog.component';
import {AddTimeDialogComponent, calendarTimeText, CLOSED_OUTSIDE} from './add-time-dialog.component';
import {OfferArticleBookingComponent} from './offer-article-booking.component';

const CALENDAR = {
  _id: 'c1', id: 'c1', slotSize: 15, slotVolume: 4,
  availability: {monday: [{from: '09:00', to: '12:00'}], tuesday: []},
  exceptions: [{date: '2026-12-24T00:00:00.000Z', time: {from: '00:00', to: '23:59'}, description: 'Christmas'}],
};

describe('OfferArticleBookingComponent', () => {
  async function setup(found = true) {
    const shared = signal<Article | null>({_id: 'a1', type: 'calendar', name: {en_GB: 'Spa'}, attributes: {calendar_id: 'c1'}});
    TestBed.configureTestingModule({
      imports: [OfferArticleBookingComponent],
      providers: [...provideJuicebarTesting(), {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article: shared, offer: {_id: 'o1', name: 'Fair'}}}],
    });
    signInTestUser();
    const calls = TestBed.inject(OfferArticleCallsService);
    const read = vi.spyOn(calls, 'getCalendar').mockResolvedValue(found ? {success: true, calendar: structuredClone(CALENDAR)} : {success: false});
    const update = vi.spyOn(calls, 'updateCalendar').mockResolvedValue({success: true});
    const open = vi.spyOn(TestBed.inject(DialogService), 'open');
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as any);
    const fixture = TestBed.createComponent(OfferArticleBookingComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, read, update, open, toast};
  }

  it('reads the calendar the article names and shows its times under their weekday, and its exceptions', async () => {
    const {element, component, read} = await setup();
    expect(read).toHaveBeenCalledWith('c1');
    const monday = component.days()[0];
    expect(monday).toEqual({day: 'monday', times: [{from: '09:00', to: '12:00'}]});
    const times = [...element.querySelectorAll<HTMLInputElement>('.booking-time input')].map(input => [input.value, input.readOnly]);
    expect(times).toEqual([['09:00', true], ['12:00', true]]);
    expect(element.textContent).toContain('24.12.2026');
    expect(element.textContent).toContain('Christmas');
  });

  it('shows 0 for the slots and no times where the calendar is not found', async () => {
    const {component, element} = await setup(false);
    expect(component.slotSize()).toBe(0);
    expect(component.slotVolume()).toBe(0);
    expect(element.querySelectorAll('.booking-time').length).toBe(0);
  });

  it('saves the slots as given, without a notice and without reading again', async () => {
    const {fixture, component, update, read, toast} = await setup();
    component.slotSize.set('30');
    component.saveSlots();
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('c1', {slotSize: '30', slotVolume: 4});
    expect(read).toHaveBeenCalledTimes(1);
    expect(toast).not.toHaveBeenCalled();
  });

  it('opens the time dialog for a weekday and reads again unless it was closed from outside', async () => {
    const {fixture, component, open, read} = await setup();
    open.mockReturnValueOnce({closed: of(CLOSED_OUTSIDE)} as any);
    component.addTime('tuesday');
    await settle(fixture);
    expect(open).toHaveBeenCalledWith(AddTimeDialogComponent, expect.objectContaining({data: {calendarId: 'c1', weekday: 'tuesday'}}));
    expect(read).toHaveBeenCalledTimes(1);
    open.mockReturnValueOnce({closed: of(undefined)} as any);
    component.addTime('monday', CALENDAR.availability.monday[0]);
    await settle(fixture);
    expect(open.mock.calls[1][1]!.data).toEqual({calendarId: 'c1', weekday: 'monday', time: {from: '09:00', to: '12:00'}});
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('removes an exception after "Ok", shows "success" and reads again; anything else only reads again', async () => {
    const {fixture, component, open, update, read, toast} = await setup();
    open.mockReturnValueOnce({closed: of(undefined)} as any);
    component.deleteException(CALENDAR.exceptions[0]);
    await settle(fixture);
    expect(open).toHaveBeenCalledWith(ConfirmationDialogComponent, expect.objectContaining({
      data: expect.objectContaining({subject: expect.any(String)}),
    }));
    expect(update).not.toHaveBeenCalled();
    expect(read).toHaveBeenCalledTimes(2);
    open.mockReturnValueOnce({closed: of(true)} as any);
    component.deleteException(CALENDAR.exceptions[0]);
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('c1', {exceptionToDelete: CALENDAR.exceptions[0]});
    expect(toast).toHaveBeenCalledWith('success', expect.any(String));
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('opens "Add exception" for the calendar', async () => {
    const {component, open} = await setup();
    open.mockReturnValueOnce({closed: of(CLOSED_OUTSIDE)} as any);
    component.addException();
    expect(open).toHaveBeenCalledWith(AddScheduleExceptionDialogComponent, expect.objectContaining({data: {calendarId: 'c1'}}));
  });
});

describe('AddTimeDialogComponent', () => {
  async function setup(time?: {from: string, to: string}) {
    const close = vi.fn();
    const backdrop = new Subject<MouseEvent>();
    const keys = new Subject<KeyboardEvent>();
    TestBed.configureTestingModule({
      imports: [AddTimeDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        {provide: DialogRef, useValue: {close, backdropClick: backdrop, keydownEvents: keys, disableClose: false}},
        {provide: DIALOG_DATA, useValue: {calendarId: 'c1', weekday: 'monday', ...(time ? {time} : {})}},
      ],
    });
    signInTestUser();
    const update = vi.spyOn(TestBed.inject(OfferArticleCallsService), 'updateCalendar').mockRejectedValue(new Error('refused'));
    const fixture = TestBed.createComponent(AddTimeDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, component: fixture.componentInstance as any, close, update, backdrop, keys};
  }

  it('writes a time as two-digit hours and minutes', () => {
    expect(calendarTimeText({hour: 9, minute: 5})).toBe('09:05');
    expect(calendarTimeText({hour: 14, minute: 30})).toBe('14:30');
  });

  it('adds a new time from 00:00 and closes whatever the answer', async () => {
    const {fixture, component, update, close} = await setup();
    component.form.setValue({from: {hour: 14, minute: 0, second: 0}, till: {hour: 16, minute: 30, second: 0}});
    component.save();
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('c1', {newTime: {from: '14:00', to: '16:30'}, weekday: 'monday'});
    expect(close).toHaveBeenCalledWith(true);
  });

  it('changes a time with the time as it was, and is off while a time is incomplete', async () => {
    const {fixture, component, update} = await setup({from: '09:00', to: '12:00'});
    expect(component.form.getRawValue()).toEqual({from: {hour: 9, minute: 0, second: 0}, till: {hour: 12, minute: 0, second: 0}});
    component.form.controls.till.setValue(null);
    expect(component.form.invalid).toBe(true);
    component.form.controls.from.setValue({hour: 10, minute: 0, second: 0});
    component.form.controls.till.setValue({hour: 12, minute: 0, second: 0});
    component.save();
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('c1', {newTime: {from: '10:00', to: '12:00'}, weekday: 'monday', time: {from: '09:00', to: '12:00'}});
  });

  it('closes as from outside on a click outside and on Escape', async () => {
    const {close, backdrop, keys} = await setup();
    backdrop.next(new MouseEvent('click'));
    keys.next(new KeyboardEvent('keydown', {key: 'Escape'}));
    expect(close.mock.calls).toEqual([[CLOSED_OUTSIDE], [CLOSED_OUTSIDE]]);
  });
});

describe('AddScheduleExceptionDialogComponent', () => {
  async function setup(saved: boolean) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddScheduleExceptionDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        {provide: DialogRef, useValue: {close, backdropClick: new Subject(), keydownEvents: new Subject(), disableClose: false}},
        {provide: DIALOG_DATA, useValue: {calendarId: 'c1'}},
      ],
    });
    signInTestUser();
    const update = vi.spyOn(TestBed.inject(OfferArticleCallsService), 'updateCalendar').mockResolvedValue({success: saved});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as any);
    const fixture = TestBed.createComponent(AddScheduleExceptionDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, component: fixture.componentInstance as any, close, update, toast};
  }

  it('sends the day at midnight, the times as HH:MM and the description', () => {
    expect(exceptionToSend({year: 2026, month: 12, day: 24}, {hour: 0, minute: 0, second: 0}, {hour: 23, minute: 59, second: 0}, 'Christmas'))
      .toEqual({date: new Date(2026, 11, 24), time: {from: '00:00', to: '23:59'}, description: 'Christmas'});
  });

  it('is off until a day is chosen; saved, it shows "success" and closes', async () => {
    const {fixture, component, update, close, toast} = await setup(true);
    expect(component.form.invalid).toBe(true);
    component.form.controls.date.setValue({year: 2026, month: 12, day: 24});
    expect(component.form.invalid).toBe(false);
    component.create();
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('c1', {exception: {date: new Date(2026, 11, 24), time: {from: '00:00', to: '00:00'}, description: null}});
    expect(toast).toHaveBeenCalledWith('success', expect.any(String));
    expect(close).toHaveBeenCalledWith(true);
  });

  it('stays open with an "error" notice when refused', async () => {
    const {fixture, component, close, toast} = await setup(false);
    component.form.controls.date.setValue({year: 2026, month: 12, day: 24});
    component.create();
    await settle(fixture);
    expect(toast).toHaveBeenCalledWith('error', expect.any(String));
    expect(close).not.toHaveBeenCalled();
  });
});
