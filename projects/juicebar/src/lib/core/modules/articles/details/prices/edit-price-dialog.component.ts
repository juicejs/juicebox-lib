import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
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
  ProgressSpinnerComponent,
  SelectComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {grossOf, loadVatRates, netOf, vatValueOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {VatRate} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {PriceDialogResult} from './add-price-dialog.component';
import {currencies} from '../../currencies';
import {currencyOf, loadPriceTerms, PriceTerm} from './prices-shared';

export interface EditPriceDialogData {
  articleId: string;
  /** The price as the list shows it: its currency is its term's where it has none; `index` is its place among the prices */
  price: {term?: string; vat: string; net: number; currency?: string; index: number};
}

/** Gross from net with a rate; equal with a rate of 0 or none */
function grossWith(net: number | null, rate: number | undefined): number | null {
  return rate && net != null ? grossOf(net, rate) : net;
}

/** Net from gross with a rate; equal with a rate of 0 or none */
function netWith(gross: number | null, rate: number | undefined): number | null {
  return rate && gross != null ? netOf(gross, rate) : gross;
}

/**
 * "Edit price": the price's term (not editable), its gross, VAT rate, net and currency. Gross and net are worked out
 * from each other with the chosen rate. "Save" writes the price over the one at its place, keeping its other fields.
 */
@Component({
  selector: 'app-edit-price-dialog',
  templateUrl: './edit-price-dialog.component.html',
  styleUrl: './edit-price-dialog.component.scss',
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
    ProgressSpinnerComponent,
    ButtonComponent,
    PromiseButtonDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class EditPriceDialogComponent implements OnInit {
  private readonly data = inject<EditPriceDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<PriceDialogResult>>(DialogRef);
  private readonly configuration = inject(ConfigurationService);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly currencies = currencies;
  protected readonly terms = signal<PriceTerm[]>([]);
  protected readonly vats = signal<VatRate[]>([]);
  /** A spinner shows until the rates and terms are read */
  protected readonly loaded = signal(false);
  protected readonly savePromise = signal<Promise<void> | null>(null);

  protected readonly form = new FormGroup({
    term: new FormControl<string | null>({value: this.data.price.term ?? null, disabled: true}, Validators.required),
    vat: new FormControl<string | null>(this.data.price.vat, Validators.required),
    net: new FormControl<number | null>(this.data.price.net, Validators.required),
    gross: new FormControl<number | null>(null),
    currency: new FormControl<string | null>(this.data.price.currency ? this.data.price.currency.toUpperCase() : null, Validators.required),
  });

  async ngOnInit(): Promise<void> {
    const [vats, terms] = await Promise.all([loadVatRates(this.configuration), loadPriceTerms(this.configuration)]);
    this.vats.set(vats);
    this.terms.set(terms);
    this.watchPrices();
    this.loaded.set(true);
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  protected cancel(): void {
    this.dialogRef.close({success: false});
  }

  /** Changing net or VAT works the gross out, changing the gross the net; the gross starts from the price's net */
  private watchPrices(): void {
    const {net, gross, vat} = this.form.controls;
    const rate = () => vatValueOf(this.vats(), vat.value);
    gross.setValue(grossWith(net.value, rate()), {emitEvent: false});
    net.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(value => gross.setValue(grossWith(value, rate()), {emitEvent: false}));
    gross.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(value => net.setValue(netWith(value, rate()), {emitEvent: false}));
    vat.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => gross.setValue(grossWith(net.value, rate()), {emitEvent: false}));
  }

  /** The price's term, the rate's key, the net rounded to five decimals and the currency's code as the list writes it */
  private async store(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const value = this.form.getRawValue();
    const code = value.currency ?? '';
    const price = {
      term: this.data.price.term,
      vat: value.vat ?? '',
      net: parseFloat(Number(value.net).toFixed(5)),
      currency: currencyOf(code)?.iso ?? code,
    };
    const result = await this.articles.updatePrices(this.data.articleId, {price, index: this.data.price.index});
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform(result?.error), this.i18n.transform('error'));
      this.dialogRef.close({success: false});
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('price_updated'), this.i18n.transform('success'));
    this.dialogRef.close({success: true});
  }
}
