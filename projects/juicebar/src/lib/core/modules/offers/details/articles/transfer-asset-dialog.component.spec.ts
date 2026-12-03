import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {TransferAssetDialogComponent} from './transfer-asset-dialog.component';
import {TransferAssetsService} from './transfer-assets.service';

describe('TransferAssetDialogComponent', () => {
  async function setup(maxAmount?: number) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [TransferAssetDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {assetId: 'asset-1', maxAmount, originAddress: '0xwallet'}},
      ],
    });
    signInTestUser();
    const service = TestBed.inject(TransferAssetsService);
    vi.spyOn(service, 'getTransferStrategies').mockResolvedValue([{key: 'user', name: 'User'}]);
    const targets = vi.spyOn(service, 'getTransferTargets').mockResolvedValue([{id: 't1', name: 'Ada'}]);
    const perform = vi.spyOn(service, 'performTargetTransfer').mockResolvedValue({success: true});
    const fixture = TestBed.createComponent(TransferAssetDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const buttons = () => Array.from(element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button'));
    const label = (key: string) => String(TestBed.inject(OffersTranslationPipe).transform(key));
    return {fixture, element, component: fixture.componentInstance as any, targets, perform, close, buttons, label};
  }

  it('a quantity of 0 keeps "Transfer" off and, once touched, says it is not valid', async () => {
    const {component, fixture, element, buttons, label} = await setup();
    component.form.patchValue({strategy: 'user', target_id: 't1'});
    component.form.controls.amount.markAsTouched();
    await settle(fixture);
    expect(buttons()[1].disabled).toBe(true);
    expect(element.textContent).toContain(label('invalid_quantity'));
  });

  it('a quantity above the first stock\'s quantity is not valid', async () => {
    const {component} = await setup(5);
    component.form.controls.amount.setValue(6);
    expect(component.form.controls.amount.errors).toEqual({max: {max: 5, actual: 6}});
    component.form.controls.amount.setValue(5);
    expect(component.form.controls.amount.valid).toBe(true);
  });

  it('choosing a method reads its targets for an empty text, typing reads them with the text', async () => {
    const {component, targets} = await setup();
    component.form.controls.strategy.setValue('user');
    component.selectStrategy();
    expect(targets).toHaveBeenLastCalledWith('', 'user');
    component.searchTargets('ad');
    expect(targets).toHaveBeenLastCalledWith('ad', 'user');
  });

  it('transfers the article\'s asset from the offer\'s wallet with the reason, then offers only "Close"', async () => {
    const {component, fixture, perform, buttons, element, label, close} = await setup();
    component.form.setValue({strategy: 'user', target_id: 't1', amount: 2, reason: ''});
    await settle(fixture);
    buttons()[1].click();
    await settle(fixture);
    expect(perform).toHaveBeenCalledWith('user', 't1', 'asset-1', 2, '0xwallet', '');
    expect(element.textContent).toContain(label('transfer_success'));
    expect(buttons().length).toBe(1);
    buttons()[0].click();
    expect(close).toHaveBeenCalledWith(true);
  });

  it('a refused transfer shows the ledger\'s error', async () => {
    const {component, fixture, perform, buttons, element, label} = await setup();
    perform.mockResolvedValue({success: false, error: 'insufficient funds'});
    component.form.setValue({strategy: 'user', target_id: 't1', amount: 2, reason: 'gift'});
    await settle(fixture);
    buttons()[1].click();
    await settle(fixture);
    expect(element.querySelector('.alert-danger')?.textContent).toContain(label('transfer_error'));
    expect(element.querySelector('.alert-danger')?.textContent).toContain('insufficient funds');
    expect(buttons().length).toBe(2);
  });
});
