import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ArticleLedgerAsset as LedgerAsset} from '../../articles.types';
import {AddDateData, AddDateDialogComponent, scheduleRoom} from './add-date-dialog.component';
import {EditDateDialogComponent} from './edit-date-dialog.component';

describe('AddDateDialogComponent', () => {
  afterEach(() => vi.useRealTimers());

  async function setup(data: AddDateData) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddDateDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: data},
      ],
    });
    signInTestUser();
    const get = vi.spyOn(TestBed.inject(AssetsService), 'get').mockResolvedValue({success: true, payload: {_id: 'asset1', amount: 100}});
    const fixture = TestBed.createComponent(AddDateDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, close, get};
  }

  it('starts at today, now for both times, and 1', async () => {
    const now = new Date();
    const {component, get} = await setup({assetId: 'asset1', dates: []});
    expect(get).toHaveBeenCalledWith('asset1');
    expect(component.form.getRawValue()).toEqual(expect.objectContaining({
      day: {year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate()},
      from: expect.objectContaining({hour: now.getHours()}),
      quantity: 1,
    }));
  });

  it('warns for 5 seconds and adds nothing where the asset\'s amount is short', async () => {
    const {fixture, component, close, element} = await setup({assetId: 'asset1', dates: [{_id: 'd1', quantity: 50}, {_id: 'd2', quantity: 30}]});
    expect(scheduleRoom({_id: 'asset1', amount: 100}, [{quantity: 50}, {quantity: 30}])).toBe(20);
    vi.useFakeTimers();
    component.form.controls.quantity.setValue(30);
    component.add();
    fixture.detectChanges();
    expect(close).not.toHaveBeenCalled();
    const label = TestBed.inject(ArticlesTranslationPipe).transform('not_enough_assets_to_issue_schedule');
    expect(element.querySelector('[role="alert"]')!.textContent).toContain(`${label} 20`);
    vi.advanceTimersByTime(5000);
    fixture.detectChanges();
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });

  it('adds the date on the day chosen at the times chosen, within the asset\'s amount', async () => {
    const {component, close} = await setup({assetId: 'asset1', dates: [{_id: 'd1', quantity: 80}]});
    component.form.setValue({
      day: {year: 2026, month: 12, day: 1}, from: {hour: 10, minute: 0, second: 0}, till: {hour: 12, minute: 0, second: 0}, quantity: 20,
    });
    component.add();
    expect(close).toHaveBeenCalledWith({from: new Date(2026, 11, 1, 10, 0), till: new Date(2026, 11, 1, 12, 0), quantity: 20});
  });
});

describe('EditDateDialogComponent', () => {
  it('fills the fields from the date and gives the changed date with its id', async () => {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [EditDateDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {_id: 'd1', from: new Date(2026, 11, 1, 10, 0), till: new Date(2026, 11, 1, 12, 30), quantity: 5}},
      ],
    });
    signInTestUser();
    const fixture = TestBed.createComponent(EditDateDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const component = fixture.componentInstance as any;
    expect(component.form.getRawValue()).toEqual({
      day: {year: 2026, month: 12, day: 1}, from: {hour: 10, minute: 0, second: 0}, till: {hour: 12, minute: 30, second: 0}, quantity: 5,
    });
    component.form.controls.quantity.setValue(8);
    component.update();
    expect(close).toHaveBeenCalledWith({from: new Date(2026, 11, 1, 10, 0), till: new Date(2026, 11, 1, 12, 30), quantity: 8, _id: 'd1'});
  });
});
