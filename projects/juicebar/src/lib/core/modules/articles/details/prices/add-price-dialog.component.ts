import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {Component, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ButtonComponent,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {grossOf, loadVatRates, netOf, vatValueOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {VatRate} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {currencies} from '../../currencies';
import {loadPriceTerms, PriceTerm} from './prices-shared';

export interface AddPriceDialogData {
  articleId: string;
}

/** How a price dialog closed: `success` once the price is stored, so the tab reads the prices again */
export interface PriceDialogResult {
  success: boolean;
}

/**
 * "Add price": a term, a gross, a VAT rate, a net and a currency. Gross and net are worked out from each other with the
 * chosen rate. "Add" adds the price after the article's prices, with its net rounded to two decimals.
 */
@Component({
  selector: 'app-add-price-dialog',
  templateUrl: './add-price-dialog.component.html',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    ErrorComponent,
    InputDirective,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    PromiseButtonDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class AddPriceDialogComponent implements OnInit {
  private readonly data = inject<AddPriceDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<PriceDialogResult>>(DialogRef);
  private readonly configuration = inject(ConfigurationService);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);

  protected readonly currencies = currencies;
  protected readonly terms = signal<PriceTerm[]>([]);
  protected readonly vats = signal<VatRate[]>([]);
  /** The form shows once the rates and terms are read */
  protected readonly loaded = signal(false);
  protected readonly addPromise = signal<Promise<void> | null>(null);

  protected readonly form = new FormGroup({
    term: new FormControl<string | null>('', Validators.required),
    vat: new FormControl<string | null>(null, Validators.required),
    net: new FormControl<number | null>(null, Validators.required),
    gross: new FormControl<number | null>(null),
    currency: new FormControl<string | null>(null, Validators.required),
  });

  constructor() {
    const {net, gross, vat} = this.form.controls;
    // Typing a net works the gross out, typing a gross the net, with the chosen rate; nothing without one or with 0
    net.valueChanges.pipe(takeUntilDestroyed()).subscribe(value => {
      const rate = this.rate();
      if (value && rate) gross.setValue(grossOf(value, rate), {emitEvent: false});
    });
    gross.valueChanges.pipe(takeUntilDestroyed()).subscribe(value => {
      const rate = this.rate();
      if (value && rate) net.setValue(netOf(value, rate), {emitEvent: false});
    });
    // Choosing a rate works the gross out from the net where there is one, else the net from the gross
    vat.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const rate = this.rate();
      if (!rate) return;
      if (net.value) {
        gross.setValue(grossOf(net.value, rate), {emitEvent: false});
      } else if (gross.value) {
        net.setValue(netOf(gross.value, rate), {emitEvent: false});
      }
    });
  }

  async ngOnInit(): Promise<void> {
    const [vats, terms] = await Promise.all([loadVatRates(this.configuration), loadPriceTerms(this.configuration)]);
    this.vats.set(vats);
    this.terms.set(terms);
    this.loaded.set(true);
  }

  protected add(): void {
    this.addPromise.set(this.create());
  }

  protected cancel(): void {
    this.dialogRef.close({success: false});
  }

  /** The term, the rate's key, the net rounded to two decimals and the currency's code, as a new price */
  private async create(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const price = {
      term: value.term ?? '',
      vat: value.vat ?? '',
      net: parseFloat(Number(value.net).toFixed(2)),
      currency: value.currency ?? '',
    };
    const result = await this.articles.updatePrices(this.data.articleId, {price});
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.i18n.transform(result?.error));
      this.dialogRef.close({success: false});
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('price_added'));
    this.dialogRef.close({success: true});
  }

  /** The chosen rate's value */
  private rate(): number | undefined {
    return vatValueOf(this.vats(), this.form.controls.vat.value);
  }
}
