import {Component, computed, input, OnInit, output, signal} from '@angular/core';
import {ErrorComponent, FormFieldComponent, InputDirective, LabelComponent} from '../../../../../ui-components';
import {AssetChoice, LedgerAsset} from '../../commerce.types';
import {CommerceTranslationPipe} from '../../i18n/commerce.translation';

/**
 * A voucher's price, where the voucher has a minimum or a maximum: in euros, the minimum at first where it has both.
 * A price outside them shows `invalid-price`; each price goes out with the bounds.
 */
@Component({
  selector: 'app-voucher-price',
  templateUrl: './voucher-price.component.html',
  imports: [FormFieldComponent, LabelComponent, InputDirective, ErrorComponent, CommerceTranslationPipe],
})
export class VoucherPriceComponent implements OnInit {
  readonly asset = input.required<LedgerAsset>();
  readonly choice = output<AssetChoice>();

  protected readonly min = computed(() => this.asset().content?.min_price?.value);
  protected readonly max = computed(() => this.asset().content?.max_price?.value);
  protected readonly shown = computed(() => !!(this.min() || this.max()));
  protected readonly price = signal<number | null>(null);
  protected readonly invalid = computed(() => {
    const price = this.price();
    const min = this.min();
    const max = this.max();
    return !!(min && max && price !== null && (price > max || price < min));
  });

  ngOnInit(): void {
    const min = this.min();
    if (min && this.max()) this.emit(min);
  }

  protected emit(typed: number | null): void {
    const price = typed === null || Number.isNaN(typed) ? null : typed;
    this.price.set(price);
    this.choice.emit({price: price ?? undefined, min_price: this.min(), max_price: this.max()});
  }
}
