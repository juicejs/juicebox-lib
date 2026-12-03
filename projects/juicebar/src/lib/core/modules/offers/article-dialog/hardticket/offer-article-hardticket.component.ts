import {Component, DestroyRef, forwardRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  SlideToggleComponent,
} from '../../../../../ui-components';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {grossOf, loadVatRates, netOf, vatValueOf} from '../../../articles/articles-shared';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';

/**
 * The Hardticket tab of "Edit article": whether the article is sent as a printed ticket, and its shipping fee as a gross
 * and a net amount, each worked out from the other at the VAT rate of the article's first price. Both are required
 * while the switch is on, and the dialog's "Save" is off while they are missing; it stores the switch and the net fee
 * in the article's attributes through the offers service. It reads the dialog's article each time it opens.
 */
@Component({
  selector: 'app-offer-article-hardticket',
  templateUrl: './offer-article-hardticket.component.html',
  styleUrl: './offer-article-hardticket.component.scss',
  imports: [
    ReactiveFormsModule,
    SlideToggleComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ErrorComponent,
    OffersTranslationPipe,
  ],
  providers: [
    OffersTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleHardticketComponent)},
  ],
})
export class OfferArticleHardticketComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly offers = inject(OffersService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly destroyRef = inject(DestroyRef);

  /** The rate of the article's first price's VAT; none for an article without prices or an unknown VAT */
  private rate: number | undefined;
  protected readonly form = new FormGroup({
    hardticket: new FormControl<boolean | undefined>(undefined),
    gross: new FormControl<number | null>(null),
    net: new FormControl<number | null>(null),
  });
  /** The form shows once the VAT rates are read, as the old tab's did */
  protected readonly loaded = signal(false);
  /** The switch is on: the fee shows, and both amounts are required */
  protected readonly switchedOn = signal(false);
  /** The dialog's "Save" is off while the form is invalid */
  readonly saveDisabled = signal(false);

  async ngOnInit(): Promise<void> {
    const rates = await loadVatRates(this.configuration).catch(() => []);
    const attributes = this.context.article()?.attributes ?? {};
    this.rate = vatValueOf(rates, this.context.article()?.prices?.[0]?.vat);
    // The switch stays undefined for an article without `hardticket`, so it is not sent unless switched
    this.form.patchValue({hardticket: attributes['hardticket'], net: attributes['shipping'] ?? null});
    if ('shipping' in attributes) this.workOutGross(attributes['shipping']);
    this.form.statusChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.saveDisabled.set(this.form.invalid));
    this.form.controls.hardticket.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(on => this.applySwitch(!!on));
    this.applySwitch(!!attributes['hardticket']);
    this.loaded.set(true);
  }

  /** A gross fee typed works out the net one; an emptied field works out nothing */
  protected grossTyped(text: string): void {
    if (!text || this.rate === undefined) return;
    this.form.controls.net.setValue(netOf(parseFloat(text), this.rate));
  }

  /** A net fee typed works out the gross one; an emptied field works out nothing */
  protected netTyped(text: string): void {
    if (text) this.workOutGross(parseFloat(text));
  }

  /** The switch and the net fee, whether the switch is on or off; the article's other attributes stay */
  async save(): Promise<void> {
    const article = this.context.article();
    // Nothing to save before the form shows
    if (!article || !this.loaded()) return;
    const {hardticket, net} = this.form.getRawValue();
    const result = await this.offers.updateArticleAttributes(article._id, {hardticket, shipping: net}).catch(() => null);
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error_while_saving_article_attributes'));
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('hardticket_saved'));
  }

  private workOutGross(net: number): void {
    if (this.rate === undefined) return;
    this.form.controls.gross.setValue(grossOf(net, this.rate));
  }

  /** Both amounts are required while the switch is on */
  private applySwitch(on: boolean): void {
    this.switchedOn.set(on);
    for (const control of [this.form.controls.gross, this.form.controls.net]) {
      if (on) control.addValidators(Validators.required);
      else control.removeValidators(Validators.required);
      control.updateValueAndValidity();
    }
    this.saveDisabled.set(this.form.invalid);
  }
}
