import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {AddOpeningTimeDialogComponent, OpeningTimeDialogData} from './add-opening-time-dialog.component';

describe('AddOpeningTimeDialogComponent', () => {
  async function setup(data: OpeningTimeDialogData, answer: unknown = {success: true}) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddOpeningTimeDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: data},
      ],
    });
    signInTestUser();
    const manage = vi.spyOn(TestBed.inject(BillboardsService), 'manageOpeningTimes').mockResolvedValue(answer as never);
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(AddOpeningTimeDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => TestBed.runInInjectionContext(() => new BillboardsTranslationPipe()).transform(key);
    return {fixture, component: fixture.componentInstance as any, element, manage, toast, close, label};
  }

  it('a new time starts at 00:00 under "Add Time - <day>"; Save sends `newTime` as HH:MM and closes on a success', async () => {
    const {component, element, manage, close, label} = await setup({billboardId: 'b1', weekday: 'tuesday'});
    expect(element.querySelector('app-dialog-title')!.textContent!.replace(/\s+/g, ' '))
      .toContain(`${label('add')} ${label('time')} - ${label('tuesday')}`);
    expect(component.form.getRawValue()).toEqual({from: {hour: 0, minute: 0, second: 0}, till: {hour: 0, minute: 0, second: 0}});
    component.form.setValue({from: {hour: 9, minute: 5, second: 0}, till: {hour: 17, minute: 30, second: 0}});
    component.save();
    await component.savePromise();
    expect(manage).toHaveBeenCalledWith('b1', {newTime: {from: '09:05', to: '17:30'}, weekday: 'tuesday'});
    expect(manage.mock.calls[0][1]).toEqual({newTime: {from: '09:05', to: '17:30', size: undefined, volume: undefined}, weekday: 'tuesday'});
    expect(close).toHaveBeenCalledWith(true);
  });

  it('a time from 18:00 to 09:00 is sent as it is', async () => {
    const {component, manage} = await setup({billboardId: 'b1', weekday: 'monday'});
    component.form.setValue({from: {hour: 18, minute: 0, second: 0}, till: {hour: 9, minute: 0, second: 0}});
    component.save();
    await component.savePromise();
    expect(manage).toHaveBeenCalledWith('b1', {newTime: {from: '18:00', to: '09:00'}, weekday: 'monday'});
  });

  it('an edited time starts at its from and to, and Save sends `editTime` with the time as listed, its size and volume kept', async () => {
    const time = {from: '08:00', to: '12:00', size: 3, volume: 10};
    const {component, element, manage, label} = await setup({billboardId: 'b1', weekday: 'monday', time});
    expect(element.querySelector('app-dialog-title')!.textContent).toContain(label('edit'));
    expect(component.form.getRawValue()).toEqual({from: {hour: 8, minute: 0, second: 0}, till: {hour: 12, minute: 0, second: 0}});
    component.form.patchValue({from: {hour: 7, minute: 0, second: 0}});
    component.save();
    await component.savePromise();
    expect(manage).toHaveBeenCalledWith('b1', {
      editTime: {from: '07:00', to: '12:00', size: 3, volume: 10},
      weekday: 'monday',
      time,
    });
  });

  it('an answer that is not a success shows its error and the dialog stays open', async () => {
    const {component, toast, close} = await setup({billboardId: 'b1', weekday: 'monday'}, {success: false, error: 'Invalid times'});
    component.save();
    await component.savePromise();
    expect(toast).toHaveBeenCalledWith('error', 'Invalid times');
    expect(close).not.toHaveBeenCalled();
  });

  it('where no error comes back, the notice shows the dictionary\'s "Error"', async () => {
    const {component, toast, close, label} = await setup({billboardId: 'b1', weekday: 'monday'}, false);
    component.save();
    await component.savePromise();
    expect(toast).toHaveBeenCalledWith('error', label('error'));
    expect(close).not.toHaveBeenCalled();
  });

  it('"Cancel" closes without sending', async () => {
    const {element, manage, close} = await setup({billboardId: 'b1', weekday: 'monday'});
    element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[0].click();
    expect(close).toHaveBeenCalledWith(false);
    expect(manage).not.toHaveBeenCalled();
  });
});
