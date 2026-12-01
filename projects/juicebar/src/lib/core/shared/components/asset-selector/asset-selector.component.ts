import {Component, computed, inject, input, model, output} from '@angular/core';
import {ButtonComponent, DialogService, IconComponent, InputDirective} from '../../../../ui-components';
import {JuiceboxService} from '../../services/Juicebox.service';
import {assetTitle} from './asset-content';
import {AssetSearchDialogComponent} from './asset-search-dialog.component';
import {AssetKind, AssetSearchDialogData, LedgerAsset} from './asset-selector.types';
import {AssetSelectorTranslationPipe} from './i18n/asset-selector.translation';

/**
 * The old asset selector: a read-only field with the chosen ledger asset's title, its placeholder the kind of asset it
 * takes. A click on it or on its search button opens the asset dialog; the asset chosen there is shown and handed on.
 * Put it in an `app-form-field` with an `app-label`, which then names the field.
 */
@Component({
  selector: 'app-asset-selector',
  templateUrl: './asset-selector.component.html',
  styleUrl: './asset-selector.component.scss',
  imports: [InputDirective, ButtonComponent, IconComponent, AssetSelectorTranslationPipe],
  providers: [AssetSelectorTranslationPipe],
})
export class AssetSelectorComponent {
  private readonly dialog = inject(DialogService);
  private readonly language = inject(JuiceboxService).getLanguage();

  /** The kind the dialog starts on, by its name (`tickets`, `package`, `vouchers`, `coupons`) */
  readonly type = input('');
  /** The kinds the dialog offers; one that is `disabled` can't be chosen */
  readonly types = input<AssetKind[]>([]);
  /** The asset shown; the one chosen in the dialog, or what the form sets (null clears it) */
  readonly asset = model<LedgerAsset | null>(null);
  /** An asset was chosen in the dialog */
  readonly selected = output<LedgerAsset>();

  protected readonly title = computed(() => assetTitle(this.asset(), this.language));

  openSearch(): void {
    this.dialog
      .open<AssetSearchDialogComponent, AssetSearchDialogData, LedgerAsset>(AssetSearchDialogComponent, {
        data: {type: this.type(), types: this.types()},
        panelClass: 'app-dialog-panel--lg',
      })
      .closed.subscribe(asset => {
        if (!asset) return;
        this.asset.set(asset);
        this.selected.emit(asset);
      });
  }
}
