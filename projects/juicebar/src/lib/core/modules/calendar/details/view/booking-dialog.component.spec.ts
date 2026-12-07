import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {BookingDialogComponent} from './booking-dialog.component';
import {BookingDialogData} from './calendar-view.types';

describe('BookingDialogComponent', () => {
  const TOUR: BookingDialogData = {
    title: 'Old town tour',
    start: new Date(2026, 11, 4, 9, 5),
    end: new Date(2026, 11, 4, 10, 0),
    description: 'Meet at the fountain',
    entity_id: 'abc',
  };

  async function setup(data: BookingDialogData) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [BookingDialogComponent],
      providers: [...provideJuicebarTesting(), {provide: DialogRef, useValue: {close}}, {provide: DIALOG_DATA, useValue: data}],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(JuiceboxService), 'getLanguage').mockReturnValue('en_GB');
    const fixture = TestBed.createComponent(BookingDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => TestBed.runInInjectionContext(() => new CalendarTranslationPipe()).transform(key);
    const fields = () => Array.from(element.querySelectorAll('app-form-field')).map(field => ({
      label: field.querySelector('app-label')!.textContent!.trim(),
      value: field.querySelector('input')!.value,
      placeholder: field.querySelector('input')!.placeholder,
      readOnly: field.querySelector('input')!.readOnly,
    }));
    const openCustomer = () => element.querySelector<HTMLButtonElement>('.open-customer');
    return {element, close, label, fields, openCustomer};
  }

  it('shows "Booking" with its name, start, end and description, none of which can be changed', async () => {
    const {element, label, fields} = await setup(TOUR);
    expect(element.querySelector('app-dialog-title')!.textContent).toContain(label('booking'));
    expect(fields().map(field => [field.label, field.value, field.readOnly])).toEqual([
      [`${label('name')}:`, 'Old town tour', true],
      [`${label('start')}:`, '4.12.2026 09:05', true],
      [`${label('end')}:`, '4.12.2026 10:00', true],
      [`${label('description')}:`, 'Meet at the fountain', true],
    ]);
    expect(element.querySelector('input[name="email"]')).toBeNull();
  });

  it('shows neither "Description:" nor "Open customer" for a booking without them; an empty name shows its label as a placeholder', async () => {
    const {fields, openCustomer, label} = await setup({title: '', start: TOUR.start, end: TOUR.end, description: null, entity_id: null});
    expect(fields().map(field => field.label)).toEqual([`${label('name')}:`, `${label('start')}:`, `${label('end')}:`]);
    expect(fields()[0].placeholder).toBe(label('name'));
    expect(openCustomer()).toBeNull();
  });

  it('"Open customer" opens the customer\'s page in a new tab and leaves the dialog open', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const {openCustomer, close, label} = await setup(TOUR);
    expect(openCustomer()!.textContent).toContain(label('open_customer'));
    openCustomer()!.click();
    expect(open).toHaveBeenCalledWith('/main/entities/details/abc', '_blank');
    expect(close).not.toHaveBeenCalled();
  });

  it('"Open customer" shows without a description too', async () => {
    const {fields, openCustomer} = await setup({...TOUR, description: null});
    expect(fields().length).toBe(3);
    expect(openCustomer()).not.toBeNull();
  });

  it('"Close" closes the dialog', async () => {
    const {element, close, label} = await setup(TOUR);
    const button = element.querySelector<HTMLButtonElement>('app-dialog-actions button')!;
    expect(button.textContent).toContain(label('close'));
    button.click();
    expect(close).toHaveBeenCalled();
  });
});
