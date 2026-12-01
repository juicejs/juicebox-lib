import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AddPriceDialogComponent} from './add-price-dialog.component';

describe('AddPriceDialogComponent', () => {
  async function setup() {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddPriceDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {articleId: 'a1'}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ConfigurationService), 'getBySchema').mockImplementation(async (schema: string) => ({
      success: true,
      payload: schema === 'pricing:vat' ? [{key: 'vat:19', name: 'Standard', value: 19}, {key: 'vat:0', name: 'None', value: 0}] : [{key: 'term:default', name: 'Default'}],
    }));
    const updatePrices = vi.spyOn(TestBed.inject(ArticlesService), 'updatePrices').mockResolvedValue({success: true});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(AddPriceDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const form = (fixture.componentInstance as any).form;
    const add = () => (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[1];
    return {fixture, form, close, updatePrices, toast, add};
  }

  it('with a rate of 19 chosen, a gross of 119 typed sets Net to 100', async () => {
    const {form} = await setup();
    form.controls.vat.setValue('vat:19');
    form.controls.gross.setValue(119);
    expect(form.controls.net.value).toBe(100);
    form.controls.net.setValue(10);
    expect(form.controls.gross.value).toBe(11.9);
  });

  it('works nothing out with a rate of 0', async () => {
    const {form} = await setup();
    form.controls.vat.setValue('vat:0');
    form.controls.net.setValue(10);
    expect(form.controls.gross.value).toBeNull();
  });

  it('"Add" is off until Term, VAT, Net and Currency are given, and adds the net rounded to two decimals', async () => {
    const {form, add, fixture, updatePrices, toast, close} = await setup();
    expect(add().disabled).toBe(true);
    form.setValue({term: 'term:default', vat: 'vat:19', net: 10.456, gross: null, currency: 'EUR'});
    await settle(fixture);
    expect(add().disabled).toBe(false);
    add().click();
    await settle(fixture);
    expect(updatePrices).toHaveBeenCalledWith('a1', {price: {term: 'term:default', vat: 'vat:19', net: 10.46, currency: 'EUR'}});
    expect(toast).toHaveBeenCalledWith('success', 'Success', '@price_added');
    expect(close).toHaveBeenCalledWith({success: true});
  });

  it('a refusal shows the backend\'s error and closes without the prices being read again', async () => {
    const {form, add, fixture, updatePrices, toast, close} = await setup();
    updatePrices.mockResolvedValue({success: false, error: 'Missing data'});
    form.setValue({term: 'term:default', vat: 'vat:19', net: 1, gross: null, currency: 'EUR'});
    await settle(fixture);
    add().click();
    await settle(fixture);
    expect(toast).toHaveBeenCalledWith('error', 'Error', '@Missing data');
    expect(close).toHaveBeenCalledWith({success: false});
  });
});
