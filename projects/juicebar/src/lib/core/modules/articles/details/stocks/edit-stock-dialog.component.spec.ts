import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ArticleLedgerAsset as LedgerAsset} from '../../articles.types';
import {EditStockData, EditStockDialogComponent, quantityLeft} from './edit-stock-dialog.component';

const TICKET: LedgerAsset = {_id: 'asset1', type: 'ticket', nfaCount: 40, strategy: {params: {activeTicketsNumber: 100}}};

describe('EditStockDialogComponent', () => {
  async function setup(stock: EditStockData['stock'], updated = true) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [EditStockDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {articleId: 'a1', stock}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(AssetsService), 'get').mockResolvedValue({success: true, payload: TICKET});
    const update = vi.spyOn(TestBed.inject(ArticlesService), 'updateSelectedStock')
      .mockResolvedValue(updated ? {success: true} : {success: false, error: 'not_allowed'});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as any);
    const fixture = TestBed.createComponent(EditStockDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const field = (name: string) => element.querySelector<HTMLInputElement>(`input[formcontrolname="${name}"]`)!;
    const type = async (name: string, value: string) => {
      field(name).value = value;
      field(name).dispatchEvent(new Event('input'));
      field(name).dispatchEvent(new Event('blur'));
      await settle(fixture);
    };
    const save = () => [...element.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent!.trim() === 'Save')!;
    const label = (key: string) => TestBed.inject(ArticlesTranslationPipe).transform(key);
    return {fixture, element, close, update, toast, field, type, save, label};
  }

  it('counts a ticket asset\'s active tickets less those issued, and another asset\'s own quantity', () => {
    expect(quantityLeft(TICKET)).toBe(60);
    expect(quantityLeft({_id: 'x', type: 'voucher', nfaQuantity: 10, nfaCount: 4})).toBe(6);
    expect(quantityLeft({_id: 'y', type: 'token', quantity: 7})).toBe(7);
  });

  it('shows Withdrawn without letting it change, and switches Save off for an empty quantity', async () => {
    const {field, type, save, element, label} = await setup({strategy: 'simple', index: 0, quantity: 3, withdrawn: 2});
    expect(field('withdrawn').disabled).toBe(true);
    expect(save().disabled).toBe(false);
    await type('quantity', '');
    expect(save().disabled).toBe(true);
    expect(element.textContent).toContain(`${label('you_must_include_a_quantity')}.`);
  });

  it('keeps the quantity within what the stock\'s asset has left', async () => {
    const {type, save, element} = await setup({strategy: 'simple', index: 0, quantity: 3, attributes: {asset: 'asset1'}});
    await type('quantity', '70');
    expect(element.textContent).toContain('Your quantity is too big. Available quantity: 60');
    expect(save().disabled).toBe(true);
  });

  it('sends the stock\'s index, numbers and attributes without the withdrawn quantity, and closes once saved', async () => {
    const {type, save, update, close, toast, label} = await setup(
      {strategy: 'simple', index: 1, quantity: 3, withdrawn: 2, purchaseLimit: 4, total: 9, attributes: {colour: 'red'}});
    await type('quantity', '12.345');
    save().click();
    await Promise.resolve();
    expect(update).toHaveBeenCalledWith('a1', {
      quantity: 12.345, purchaseLimit: 4, minimumPurchaseLimit: null, total: 9, index: 1, attributes: {colour: 'red'},
    });
    await Promise.resolve();
    expect(toast).toHaveBeenCalledWith('success', label('stock_updated'), 'Success');
    expect(close).toHaveBeenCalledWith(true);
  });

  it('shows the backend\'s error and stays open when the save is refused', async () => {
    const {save, close, toast, label} = await setup({strategy: 'simple', index: 0, quantity: 3}, false);
    save().click();
    await Promise.resolve();
    await Promise.resolve();
    expect(toast).toHaveBeenCalledWith('error', label('not_allowed'), 'Error');
    expect(close).not.toHaveBeenCalled();
  });
});
