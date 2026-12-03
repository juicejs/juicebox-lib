import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {Component, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators} from '@angular/forms';
import {toSignal} from '@angular/core/rxjs-interop';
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
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {TransferStrategy, TransferTarget} from './offer-articles.types';
import {TransferAssetsService} from './transfer-assets.service';

/** What the Articles tab gives the dialog: the article's asset, the most that may go, and the offer's wallet */
export interface TransferAssetDialogData {
  /** The id kept in the article's `attributes.asset`; none where it has none there */
  assetId?: string;
  /** The quantity of the article's first stock, where it has one */
  maxAmount?: number;
  /** The address of the offer's first wallet */
  originAddress?: string;
}

/**
 * "Transfer": some of an article's asset from the offer's wallet to a target, by one of the ledger's transfer methods,
 * with a reason. Done, it shows so and offers only "Close"; refused, it shows the ledger's error.
 */
@Component({
  selector: 'app-transfer-asset-dialog',
  templateUrl: './transfer-asset-dialog.component.html',
  styleUrl: './transfer-asset-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ErrorComponent,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    PromiseButtonDirective,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class TransferAssetDialogComponent implements OnInit {
  private readonly service = inject(TransferAssetsService);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  private readonly data: TransferAssetDialogData = inject(DIALOG_DATA, {optional: true}) ?? {};

  protected readonly form = new FormGroup({
    strategy: new FormControl<string | null>(null, Validators.required),
    target_id: new FormControl<string | null>(null, Validators.required),
    amount: new FormControl<number | null>(0, amountValidators(this.data.maxAmount)),
    reason: new FormControl<string>(''),
  });
  protected readonly formStatus = toSignal(this.form.statusChanges, {initialValue: this.form.status});

  protected readonly strategies = signal<TransferStrategy[]>([]);
  protected readonly targets = signal<TransferTarget[]>([]);
  protected readonly transferPromise = signal<Promise<void> | null>(null);
  /** The outcome of the last transfer; none before one */
  protected readonly outcome = signal<{success: boolean; error?: string} | null>(null);
  /** Counts the readings of the targets, so a slower older answer can't replace a newer one */
  private targetsRequest = 0;

  async ngOnInit(): Promise<void> {
    const strategies = await this.service.getTransferStrategies().catch(() => null);
    this.strategies.set(Array.isArray(strategies) ? strategies : []);
  }

  /** Choosing or clearing a method reads the targets for an empty text */
  protected selectStrategy(): void {
    void this.readTargets('');
  }

  /** Typing reads the targets again with the text */
  protected searchTargets(text: string): void {
    void this.readTargets(text);
  }

  protected transfer(): void {
    this.transferPromise.set(this.send());
  }

  protected close(): void {
    this.dialogRef.close(true);
  }

  private async send(): Promise<void> {
    const value = this.form.getRawValue();
    if (!value.strategy || !value.target_id) return;
    const result = await this.service.performTargetTransfer(value.strategy, value.target_id, this.data.assetId,
      Number(value.amount), this.data.originAddress, value.reason || '').catch((error: unknown) => ({success: false, error: String(error ?? '')}));
    this.outcome.set(result?.success ? {success: true} : {success: false, error: result?.error});
  }

  private async readTargets(text: string): Promise<void> {
    const request = ++this.targetsRequest;
    const targets = await this.service.getTransferTargets(text, this.form.controls.strategy.value).catch(() => null);
    if (request !== this.targetsRequest) return;
    this.targets.set(Array.isArray(targets) ? targets : []);
  }
}

/** Required, at least 1 and, where the article's first stock has a quantity, at most that */
function amountValidators(max: number | undefined): ValidatorFn[] {
  return [Validators.required, Validators.min(1), ...(max != null ? [Validators.max(max)] : [])];
}
