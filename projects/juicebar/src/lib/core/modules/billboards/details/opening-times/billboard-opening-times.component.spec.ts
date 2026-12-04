import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {BillboardsService} from '../../billboards.service';
import {Billboard} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {AddOpeningTimeDialogComponent} from './add-opening-time-dialog.component';
import {BillboardOpeningTimesComponent} from './billboard-opening-times.component';

describe('BillboardOpeningTimesComponent', () => {
  const MORNING = {from: '08:00', to: '12:00'};
  const AFTERNOON = {from: '14:00', to: '18:00'};
  const BILLBOARD: Billboard = {
    _id: 'b1',
    title: {en_GB: 'Vendor'},
    attributes: {openingTimes: {monday: [MORNING, AFTERNOON]}, additionalTimesText: {en_GB: '<p>Info</p>'}},
  };

  async function setup(billboard: Billboard = BILLBOARD, saved = true) {
    TestBed.configureTestingModule({
      imports: [BillboardOpeningTimesComponent],
      providers: [
        ...provideJuicebarTesting(),
        BillboardsTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'b1'})}}}},
      ],
    });
    signInTestUser();
    const billboards = TestBed.inject(BillboardsService);
    const get = vi.spyOn(billboards, 'get').mockResolvedValue({success: true, payload: structuredClone(billboard)});
    let answerRemoval!: (value: unknown) => void;
    const manage = vi.spyOn(billboards, 'manageOpeningTimes')
      .mockImplementation(() => new Promise(resolve => answerRemoval = resolve) as never);
    const update = vi.spyOn(billboards, 'updateBillboard').mockResolvedValue({success: saved});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const closed = new Subject<boolean | undefined>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({closed} as never);
    const fixture = TestBed.createComponent(BillboardOpeningTimesComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => TestBed.inject(BillboardsTranslationPipe).transform(key);
    const day = (index: number) => element.querySelectorAll<HTMLElement>('.day')[index];
    return {
      fixture, component: fixture.componentInstance as any, element, get, manage, update, toast, crumb, open, closed, label, day,
      answer: (value: unknown) => answerRemoval(value),
    };
  }

  afterEach(() => vi.useRealTimers());

  it('shows the days Monday to Sunday, each with its times in the order read and "Add", and sets the breadcrumb', async () => {
    const {element, day, label, crumb, get} = await setup();
    expect(get).toHaveBeenCalledWith('b1');
    expect(Array.from(element.querySelectorAll('.day-name')).map(name => name.textContent))
      .toEqual(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(key => label(key)));
    expect(Array.from(day(0).querySelectorAll('.entry-time')).map(time => time.textContent))
      .toEqual(['08:00', '12:00', '14:00', '18:00']);
    expect(element.querySelectorAll('.add-button').length).toBe(7);
    expect(crumb).toHaveBeenCalledWith({location: label('billboards'), subject: 'Vendor', link: '/main/billboards'});
  });

  it('opening times read as texts per language show no times', async () => {
    const {element} = await setup({_id: 'b1', attributes: {openingTimes: {en_GB: 'Mo-Fr', de_DE: 'Mo-Fr'} as never}});
    expect(element.querySelectorAll('.entry').length).toBe(0);
    expect(element.querySelectorAll('.add-button').length).toBe(7);
  });

  it('"Add" and the pencil open the dialog for the day; however it closes, the billboard is read again', async () => {
    const {component, open, closed, get, fixture} = await setup();
    component.openTime('tuesday');
    expect(open).toHaveBeenCalledWith(AddOpeningTimeDialogComponent, {data: {billboardId: 'b1', weekday: 'tuesday', time: undefined}});
    component.openTime('monday', component.days()[0].times[0]);
    expect(open.mock.calls[1][1]).toEqual({data: {billboardId: 'b1', weekday: 'monday', time: MORNING}});
    closed.next(undefined);
    await settle(fixture);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('the bin sends the time as listed, asks nothing, spins every pencil and bin, and takes the time off once answered', async () => {
    const {component, manage, answer, fixture, day, toast, get} = await setup();
    const removal = component.removeTime('monday', component.days()[0].times[0]);
    await settle(fixture);
    expect(manage).toHaveBeenCalledWith('b1', {removeTime: MORNING, weekday: 'monday'});
    expect(Array.from(day(0).querySelectorAll<HTMLButtonElement>('.entry-actions button')).every(button => button.disabled)).toBe(true);
    answer({success: false});
    await removal;
    await settle(fixture);
    expect(Array.from(day(0).querySelectorAll('.entry-time')).map(time => time.textContent)).toEqual(['14:00', '18:00']);
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('a text of 401 characters shows "Too many characters" and "Save" sends nothing', async () => {
    const {component, fixture, element, update, label} = await setup();
    vi.useFakeTimers();
    component.text.set('x'.repeat(401));
    fixture.detectChanges();
    expect(element.querySelector('.alert-danger')!.textContent).toContain(label('too_many_characters'));
    component.saveText();
    await vi.advanceTimersByTimeAsync(300);
    expect(update).not.toHaveBeenCalled();
  });

  it('"Save" sends the text in the admin\'s language 0.3 seconds later and shows "Success"; then nothing asks', async () => {
    const {component, update, toast, label} = await setup();
    vi.useFakeTimers();
    component.text.set('<p>Closed on holidays</p>');
    expect(component.hasUnsavedChanges()).toBe(true);
    component.saveText();
    await vi.advanceTimersByTimeAsync(300);
    await component.savePromise();
    expect(update).toHaveBeenCalledWith('b1', {'attributes.additionalTimesText.en_GB': '<p>Closed on holidays</p>'});
    expect(toast).toHaveBeenCalledWith('success', label('success'));
    expect(component.hasUnsavedChanges()).toBe(false);
  });

  it('a refused save shows nothing and the text still counts as not saved', async () => {
    const {component, toast} = await setup(BILLBOARD, false);
    vi.useFakeTimers();
    component.text.set('<p>Changed</p>');
    component.saveText();
    await vi.advanceTimersByTimeAsync(300);
    await component.savePromise();
    expect(toast).not.toHaveBeenCalled();
    expect(component.hasUnsavedChanges()).toBe(true);
  });
});
