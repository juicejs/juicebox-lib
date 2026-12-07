import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CalendarService} from '../../calendar.service';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {TimeDialogComponent, TimeDialogData} from './time-dialog.component';

describe('TimeDialogComponent', () => {
  const MORNING = {from: '08:00', to: '12:00', size: 30, volume: 2};

  async function setup(data: TimeDialogData, answer: () => Promise<unknown> = async () => ({success: true})) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [TimeDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: data},
      ],
    });
    signInTestUser();
    const update = vi.spyOn(TestBed.inject(CalendarService), 'update').mockImplementation(answer as never);
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(TimeDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => TestBed.runInInjectionContext(() => new CalendarTranslationPipe()).transform(key);
    const saveButton = () => element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[1];
    const numbers = () => Array.from(element.querySelectorAll<HTMLInputElement>('input[type="number"]'));
    /** Types into a unit of a picker: 0 hours, 1 minutes of "Time from:", 2 and 3 of "Time to:" */
    const typeUnit = async (index: number, text: string) => {
      const unit = element.querySelectorAll<HTMLInputElement>('.app-timepicker-input')[index];
      unit.value = text;
      unit.dispatchEvent(new Event('change'));
      await settle(fixture);
    };
    return {fixture, component: fixture.componentInstance as any, element, update, toast, close, label, saveButton, numbers, typeUnit};
  }

  it('a new time: "Add Time - Tuesday" at 00:00, empty numbers; Save sends `newTime` as HH:MM without size and volume', async () => {
    const {component, element, update, close, label, numbers, typeUnit} = await setup({calendarId: 'c1', weekday: 'tuesday'});
    expect(element.querySelector('app-dialog-title')!.textContent!.replace(/\s+/g, ' '))
      .toContain(`${label('add')} ${label('time')} - ${label('tuesday')}`);
    expect(component.form.getRawValue()).toEqual({
      from: {hour: 0, minute: 0, second: 0}, till: {hour: 0, minute: 0, second: 0}, size: null, volume: null,
    });
    expect(numbers().map(input => [input.value, input.placeholder])).toEqual([['', '0'], ['', '0']]);
    await typeUnit(0, '9');
    await typeUnit(1, '5');
    await typeUnit(2, '17');
    await typeUnit(3, '30');
    component.save();
    await component.savePromise();
    expect(update).toHaveBeenCalledWith({_id: 'c1', newTime: {from: '09:05', to: '17:30'}, weekday: 'tuesday'});
    expect(Object.keys(update.mock.calls[0][0]['newTime'] as object)).toEqual(['from', 'to']);
    expect(close).toHaveBeenCalledWith(true);
  });

  it('a time from 18:00 to 09:00 is sent as it is', async () => {
    const {component, update} = await setup({calendarId: 'c1', weekday: 'monday'});
    component.form.patchValue({from: {hour: 18, minute: 0, second: 0}, till: {hour: 9, minute: 0, second: 0}});
    component.save();
    await component.savePromise();
    expect(update).toHaveBeenCalledWith({_id: 'c1', newTime: {from: '18:00', to: '09:00'}, weekday: 'monday'});
  });

  it('a time being changed: "Edit Time - Monday" at its times, size and volume; Save sends `editTime` and the time as listed', async () => {
    const {component, element, update, label, numbers} = await setup({calendarId: 'c1', weekday: 'monday', time: MORNING});
    expect(element.querySelector('app-dialog-title')!.textContent!.replace(/\s+/g, ' '))
      .toContain(`${label('edit')} ${label('time')} - ${label('monday')}`);
    expect(component.form.getRawValue()).toEqual({
      from: {hour: 8, minute: 0, second: 0}, till: {hour: 12, minute: 0, second: 0}, size: 30, volume: 2,
    });
    expect(numbers().map(input => input.value)).toEqual(['30', '2']);
    component.form.patchValue({from: {hour: 7, minute: 0, second: 0}});
    component.save();
    await component.savePromise();
    expect(update).toHaveBeenCalledWith({
      _id: 'c1',
      editTime: {from: '07:00', to: '12:00', size: 30, volume: 2},
      weekday: 'monday',
      time: MORNING,
    });
  });

  it('a cleared number goes as empty (null), a typed one as a number', async () => {
    const {component, fixture, update, numbers} = await setup({calendarId: 'c1', weekday: 'monday', time: MORNING});
    const [size, volume] = numbers();
    size.value = '';
    size.dispatchEvent(new Event('input'));
    volume.value = '5';
    volume.dispatchEvent(new Event('input'));
    await settle(fixture);
    component.save();
    await component.savePromise();
    expect(update.mock.calls[0][0]['editTime']).toEqual({from: '08:00', to: '12:00', size: null, volume: 5});
  });

  it('an emptied hour turns "Save" off; filled in again, it is on', async () => {
    const {saveButton, typeUnit} = await setup({calendarId: 'c1', weekday: 'monday'});
    expect(saveButton().disabled).toBe(false);
    await typeUnit(2, '');
    expect(saveButton().disabled).toBe(true);
    await typeUnit(2, '10');
    expect(saveButton().disabled).toBe(false);
  });

  it('an answer that is not a success shows "Invalid times"; the dialog stays open with its input', async () => {
    const {component, toast, close, label} = await setup({calendarId: 'c1', weekday: 'monday'}, async () => ({success: false}));
    component.form.patchValue({from: {hour: 9, minute: 5, second: 0}, till: {hour: 17, minute: 30, second: 0}});
    component.save();
    await component.savePromise();
    expect(toast).toHaveBeenCalledWith('error', label('invalid_times'));
    expect(close).not.toHaveBeenCalled();
    expect(component.form.getRawValue().from).toEqual({hour: 9, minute: 5, second: 0});
  });

  it('a refusal the backend answers with `false` shows "Invalid times" too', async () => {
    const {component, toast, close, label} = await setup({calendarId: 'c1', weekday: 'monday'}, async () => false);
    component.save();
    await component.savePromise();
    expect(toast).toHaveBeenCalledWith('error', label('invalid_times'));
    expect(close).not.toHaveBeenCalled();
  });

  it('where no answer comes, nothing shows and the dialog stays open', async () => {
    const {component, toast, close} = await setup({calendarId: 'c1', weekday: 'monday'}, () => Promise.reject(new Error('500')));
    component.save();
    await component.savePromise();
    expect(toast).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it('"Cancel" closes without sending', async () => {
    const {element, update, close} = await setup({calendarId: 'c1', weekday: 'monday'});
    element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[0].click();
    expect(close).toHaveBeenCalledWith(false);
    expect(update).not.toHaveBeenCalled();
  });
});
