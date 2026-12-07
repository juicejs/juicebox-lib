import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CalendarService} from '../../calendar.service';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {CLOSED_OUTSIDE, ExceptionDialogComponent} from './exception-dialog.component';

describe('ExceptionDialogComponent', () => {
  const CHRISTMAS = {year: 2026, month: 12, day: 24};

  async function setup(answer: () => Promise<unknown> = async () => ({success: true})) {
    const close = vi.fn();
    const backdropClick = new Subject<MouseEvent>();
    const keydownEvents = new Subject<KeyboardEvent>();
    const dialogRef = {close, disableClose: false, backdropClick, keydownEvents};
    TestBed.configureTestingModule({
      imports: [ExceptionDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        {provide: DialogRef, useValue: dialogRef},
        {provide: DIALOG_DATA, useValue: {calendarId: 'c1'}},
      ],
    });
    signInTestUser();
    const update = vi.spyOn(TestBed.inject(CalendarService), 'update').mockImplementation(answer as never);
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(ExceptionDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => TestBed.runInInjectionContext(() => new CalendarTranslationPipe()).transform(key);
    const createButton = () => element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[1];
    return {
      fixture, component: fixture.componentInstance as any, element, update, toast, close, label, createButton, dialogRef,
      backdropClick, keydownEvents,
    };
  }

  it('opens as "Add exception" on the current month, no day chosen, both times at 00:00, no description; "Create" off', async () => {
    const {component, element, label, createButton} = await setup();
    expect(element.querySelector('app-dialog-title')!.textContent).toContain(label('add_exception'));
    expect(component.form.getRawValue()).toEqual({
      date: null, time_from: {hour: 0, minute: 0, second: 0}, time_to: {hour: 0, minute: 0, second: 0}, description: null,
    });
    const today = new Date();
    expect(component.startDate.getFullYear()).toBe(today.getFullYear());
    expect(component.startDate.getMonth()).toBe(today.getMonth());
    expect(element.querySelector('.app-calendar-day-selected')).toBeNull();
    expect(element.querySelector('textarea')!.placeholder).toBe(label('description'));
    expect(createButton().disabled).toBe(true);
  });

  it('a day chosen turns "Create" on; the minutes of "Time to:" emptied turn it off again', async () => {
    const {element, fixture, createButton} = await setup();
    element.querySelector<HTMLButtonElement>('.app-calendar-day:not(.app-calendar-day-outside)')!.click();
    await settle(fixture);
    expect(createButton().disabled).toBe(false);
    const minutes = element.querySelectorAll<HTMLInputElement>('.app-timepicker-input')[3];
    minutes.value = '';
    minutes.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(createButton().disabled).toBe(true);
  });

  it('"Create" sends the day at 00:00 UTC, the times as HH:MM and the description; a success shows "success" and closes', async () => {
    const {component, update, toast, close, label} = await setup();
    component.form.setValue({
      date: CHRISTMAS, time_from: {hour: 10, minute: 0, second: 0}, time_to: {hour: 12, minute: 0, second: 0}, description: 'Closed',
    });
    component.create();
    await component.createPromise();
    expect(update).toHaveBeenCalledWith({
      _id: 'c1',
      exception: {date: new Date('2026-12-24T00:00:00.000Z'), time: {from: '10:00', to: '12:00'}, description: 'Closed'},
    });
    expect(toast).toHaveBeenCalledWith('success', label('success_as_written'));
    expect(close).toHaveBeenCalledWith(true);
  });

  it('a description never touched goes as empty (null), and a from after its to as it is', async () => {
    const {component, update} = await setup();
    component.form.patchValue({date: CHRISTMAS, time_from: {hour: 18, minute: 0, second: 0}, time_to: {hour: 9, minute: 5, second: 0}});
    component.create();
    await component.createPromise();
    expect(update.mock.calls[0][0]['exception']).toEqual({
      date: new Date('2026-12-24T00:00:00.000Z'), time: {from: '18:00', to: '09:05'}, description: null,
    });
  });

  it('an answer that is not a success shows "error" and the dialog stays open', async () => {
    const {component, toast, close, label} = await setup(async () => ({success: false}));
    component.form.patchValue({date: CHRISTMAS});
    component.create();
    await component.createPromise();
    expect(toast).toHaveBeenCalledWith('error', label('error_as_written'));
    expect(close).not.toHaveBeenCalled();
  });

  it('where no answer comes, nothing shows and the dialog stays open', async () => {
    const {component, toast, close} = await setup(() => Promise.reject(new Error('500')));
    component.form.patchValue({date: CHRISTMAS});
    component.create();
    await component.createPromise();
    expect(toast).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it('"Cancel" closes with `false` without sending; a click outside and Escape close it as dismissed', async () => {
    const {element, update, close, dialogRef, backdropClick, keydownEvents} = await setup();
    expect(dialogRef.disableClose).toBe(true);
    element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[0].click();
    expect(close).toHaveBeenLastCalledWith(false);
    backdropClick.next(new MouseEvent('click'));
    expect(close).toHaveBeenLastCalledWith(CLOSED_OUTSIDE);
    close.mockClear();
    keydownEvents.next(new KeyboardEvent('keydown', {key: 'Escape'}));
    expect(close).toHaveBeenCalledWith(CLOSED_OUTSIDE);
    expect(update).not.toHaveBeenCalled();
  });
});
