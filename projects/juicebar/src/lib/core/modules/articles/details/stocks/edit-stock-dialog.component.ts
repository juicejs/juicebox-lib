import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {ChangeDetectorRef, Component, inject, OnInit, signal} from '@angular/core';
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
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {ArticleStock} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ArticleLedgerAsset as LedgerAsset} from '../../articles.types';
import {StockChange} from '../../articles.types';

export interface EditStockData {
  articleId: string;
  stock: ArticleStock & {index: number};
}

/**
 * How many a stock's ledger asset has left: for a ticket or voucher its NFA quantity (its strategy's
 * `activeTicketsNumber` where it has one) less the NFAs issued, for any other asset its own quantity
 */
export function quantityLeft(asset: LedgerAsset): number | undefined {
  const nfaQuantity = asset.strategy?.params?.activeTicketsNumber || asset.nfaQuantity;
  if (asset.type == 'ticket' || asset.type == 'voucher') return (nfaQuantity ?? NaN) - (asset.nfaCount ?? NaN);
  return asset.quantity;
}

/**
 * "Edit stock": the stock's quantity, purchase limits, total and attributes, with the withdrawn quantity shown but not
 * changed. Where the stock names a ledger asset, the quantity can't be more than the asset has left. Closes with
 * `true` once saved, `false` by Cancel and nothing by the ×.
 */
@Component({
  selector: 'app-edit-stock-dialog',
  templateUrl: './edit-stock-dialog.component.html',
  styleUrl: './edit-stock-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    ErrorComponent,
    InputDirective,
    ButtonComponent,
    PromiseButtonDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class EditStockDialogComponent implements OnInit {
  private readonly data = inject<EditStockData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  private readonly articles = inject(ArticlesService);
  private readonly assets = inject(AssetsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly changeDetector = inject(ChangeDetectorRef);

  private readonly stock = this.data.stock;
  /** The stock's attributes, each a text field named by its key */
  protected readonly attributeKeys = Object.keys(this.stock.attributes ?? {});
  protected readonly form = new FormGroup({
    quantity: new FormControl<number | null>(this.stock.quantity ?? null, Validators.required),
    purchaseLimit: new FormControl<number | null>(this.stock.purchaseLimit ?? null),
    minimumPurchaseLimit: new FormControl<number | null>(this.stock.minimumPurchaseLimit ?? null),
    withdrawn: new FormControl<number | null>({value: this.stock.withdrawn ?? null, disabled: true}),
    total: new FormControl<number | null>(this.stock.total ?? null),
    attributes: new FormGroup<Record<string, FormControl<unknown>>>(Object.fromEntries(
      this.attributeKeys.map(key => [key, new FormControl<unknown>(this.stock.attributes?.[key])]))),
  });
  /** What the stock's ledger asset has left, once it is read */
  protected readonly available = signal<number | undefined>(undefined);
  protected readonly savePromise = signal<Promise<void> | null>(null);

  async ngOnInit(): Promise<void> {
    const assetId = this.stock.attributes?.['asset'];
    if (!assetId) return;
    const asset = (await this.assets.get<LedgerAsset>(assetId))?.payload;
    if (!asset) return;
    const left = quantityLeft(asset);
    this.available.set(left);
    this.form.controls.quantity.setValidators([Validators.required, Validators.max(left)]);
    this.form.controls.quantity.updateValueAndValidity();
    // The quantity's new limit shows at once, also while it is not touched
    this.changeDetector.markForCheck();
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  private async store(): Promise<void> {
    const value = this.form.getRawValue();
    const change: StockChange = {
      quantity: value.quantity,
      purchaseLimit: value.purchaseLimit,
      minimumPurchaseLimit: value.minimumPurchaseLimit,
      total: value.total,
      index: this.stock.index,
      attributes: {...value.attributes},
    };
    const result = await this.articles.updateSelectedStock(this.data.articleId, change);
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform(result?.error), this.i18n.transform('error'));
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('stock_updated'), this.i18n.transform('success'));
    this.dialogRef.close(true);
  }
}
