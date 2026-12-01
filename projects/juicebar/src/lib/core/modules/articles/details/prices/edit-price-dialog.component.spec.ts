import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {EditPriceDialogComponent, EditPriceDialogData} from './edit-price-dialog.component';

describe('EditPriceDialogComponent', () => {
  async function setup(price: EditPriceDialogData['price']) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [EditPriceDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {articleId: 'a1', price}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ConfigurationService), 'getBySchema').mockImplementation(async (schema: string) => ({
      success: true,
      payload: schema === 'pricing:vat' ? [{key: 'vat:19', name: 'Standard', value: 19}, {key: 'vat:0', name: 'None', value: 0}] : [{key: 'term:default', name: 'Default'}],
    }));
    const updatePrices = vi.spyOn(TestBed.inject(ArticlesService), 'updatePrices').mockResolvedValue({success: true});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(EditPriceDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const form = (fixture.componentInstance as any).form;
    const save = () => element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[1];
    return {fixture, form, close, updatePrices, toast, save};
  }

  it('starts with the currency in capitals and the gross worked out; saves the price at its place', async () => {
    const {form, save, fixture, updatePrices, toast, close} = await setup({term: 'term:default', vat: 'vat:19', net: 10, currency: 'eur', index: 2});
    expect(form.controls.currency.value).toBe('EUR');
    expect(form.controls.gross.value).toBe(11.9);
    expect(form.controls.term.disabled).toBe(true);
    form.controls.gross.setValue(23.8);
    expect(form.controls.net.value).toBe(20);
    form.controls.vat.setValue('vat:0');
    expect(form.controls.gross.value).toBe(20);
    form.controls.net.setValue(1.123456);
    save().click();
    await settle(fixture);
    expect(updatePrices).toHaveBeenCalledWith('a1', {price: {term: 'term:default', vat: 'vat:0', net: 1.12346, currency: 'EUR'}, index: 2});
    expect(toast).toHaveBeenCalledWith('success', 'Price has been updated!', 'Success');
    expect(close).toHaveBeenCalledWith({success: true});
  });

  it('a price without a currency, whose term has none either, opens with Currency empty and "Save" off', async () => {
    const {form, save} = await setup({term: 'term:default', vat: 'vat:19', net: 10, index: 0});
    expect(form.controls.currency.value).toBeNull();
    expect(save().disabled).toBe(true);
  });
});
