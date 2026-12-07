import {DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {CalendarService} from '../calendar.service';
import {CalendarTranslationPipe} from '../i18n/calendar.translation';
import {CalendarCreateDialogComponent, CLOSED_OUTSIDE} from './calendar-create-dialog.component';

describe('CalendarCreateDialogComponent', () => {
  async function setup(create?: () => Promise<unknown>) {
    const close = vi.fn();
    const backdrop = new Subject<MouseEvent>();
    const keys = new Subject<KeyboardEvent>();
    const dialogRef = {close, backdropClick: backdrop, keydownEvents: keys, disableClose: false};
    TestBed.configureTestingModule({
      imports: [CalendarCreateDialogComponent],
      providers: [...provideJuicebarTesting(), {provide: DialogRef, useValue: dialogRef}, CalendarTranslationPipe],
    });
    signInTestUser();
    const createCall = vi.spyOn(TestBed.inject(CalendarService), 'create')
      .mockImplementation((create ?? (async () => ({success: true}))) as never);
    const fixture = TestBed.createComponent(CalendarCreateDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const createButton = () => element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[1];
    const label = (key: string) => TestBed.inject(CalendarTranslationPipe).transform(key);
    return {fixture, component: fixture.componentInstance as any, element, createCall, close, backdrop, keys, dialogRef, createButton, label};
  }

  it('opens "Create Calendar" with "Name:" empty, "Europe/Berlin" chosen and "Create" off', async () => {
    const {element, component, createButton, label} = await setup();
    expect(element.querySelector('app-dialog-title')!.textContent).toContain(label('create_calendar'));
    expect(element.querySelector('app-label')!.textContent).toContain(`${label('name')}:`);
    expect(element.querySelector('app-select')!.textContent).toContain('Europe/Berlin');
    expect(component.form.getRawValue()).toEqual({name: '', zone: 'Europe/Berlin'});
    expect(createButton().disabled).toBe(true);
  });

  it('"Create" sends the name and the zone picked, and closes with true once answered', async () => {
    const {fixture, component, createCall, close, createButton} = await setup();
    component.form.setValue({name: 'Tours', zone: 'Africa/Casablanca'});
    await settle(fixture);
    expect(createButton().disabled).toBe(false);
    component.create();
    await settle(fixture);
    expect(createCall).toHaveBeenCalledWith('Tours', 'Africa/Casablanca');
    expect(close).toHaveBeenCalledWith(true);
  });

  it('a refusal closes the dialog too, without a notice', async () => {
    const {fixture, component, close} = await setup(async () => false);
    component.form.setValue({name: 'Tours', zone: 'Europe/Berlin'});
    component.create();
    await settle(fixture);
    expect(close).toHaveBeenCalledWith(true);
  });

  it('while `create` runs, "Create" cannot be clicked; where the call fails, the dialog stays open and "Create" is on', async () => {
    let fail!: (error: unknown) => void;
    const {fixture, component, createCall, close, createButton} = await setup(() => new Promise((_, reject) => fail = reject));
    component.form.setValue({name: 'Tours', zone: 'Europe/Berlin'});
    await settle(fixture);
    createButton().click();
    await settle(fixture);
    expect(createButton().disabled).toBe(true);
    component.create();
    expect(createCall).toHaveBeenCalledTimes(1);
    fail(new Error('500'));
    await settle(fixture);
    expect(close).not.toHaveBeenCalled();
    expect(createButton().disabled).toBe(false);
  });

  it('an emptied name marks "Name:" without a message text and keeps "Create" off; a cleared zone keeps it off', async () => {
    const {fixture, component, element, createButton} = await setup();
    const name = element.querySelector<HTMLInputElement>('input[formcontrolname="name"]')!;
    name.value = 'Tours';
    name.dispatchEvent(new Event('input'));
    name.value = '';
    name.dispatchEvent(new Event('input'));
    name.dispatchEvent(new Event('blur'));
    await settle(fixture);
    expect(name.classList).toContain('ng-invalid');
    expect(name.classList).toContain('ng-touched');
    expect(element.querySelector('app-error')).toBeNull();
    expect(createButton().disabled).toBe(true);

    component.form.setValue({name: 'Tours', zone: null});
    await settle(fixture);
    expect(createButton().disabled).toBe(true);
  });

  it('"Cancel" sends nothing and closes with false; Escape and a click outside close it as from outside', async () => {
    const {component, createCall, close, backdrop, keys, dialogRef} = await setup();
    expect(dialogRef.disableClose).toBe(true);
    component.cancel();
    expect(close).toHaveBeenLastCalledWith(false);
    keys.next(new KeyboardEvent('keydown', {key: 'Escape'}));
    expect(close).toHaveBeenLastCalledWith(CLOSED_OUTSIDE);
    close.mockClear();
    backdrop.next(new MouseEvent('click'));
    expect(close).toHaveBeenLastCalledWith(CLOSED_OUTSIDE);
    expect(createCall).not.toHaveBeenCalled();
  });
});
