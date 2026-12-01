import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup} from '@angular/forms';
import {
  ButtonComponent,
  DateStruct,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  TimeStruct,
} from '../../../../../ui-components';
import {HelperService} from '../../../../shared/services/helper.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ArticleLedgerAsset as LedgerAsset} from '../../articles.types';
import {ScheduleDateChange} from './article-schedule.component';
import {ScheduleDate} from '../../articles.types';
import {DateFieldsComponent, ScheduleDateForm, scheduleDateChange} from './date-fields.component';

export interface AddDateData {
  /** The article's ledger asset (`attributes.asset._id`) */
  assetId?: string;
  /** The schedule's dates, whose quantities count against the asset's amount */
  dates: ScheduleDate[];
}

/** How long the warning about the asset's amount shows */
const WARNING_MS = 5000;

/** How many more the schedule can issue: the asset's amount less the quantities of its dates */
export function scheduleRoom(asset: LedgerAsset, dates: ScheduleDate[]): number {
  const scheduled = dates.reduce((sum, date) => sum + (date.quantity ?? 0), 0);
  return (asset.amount ?? NaN) - scheduled;
}

/**
 * "Add date": a day with a start and an end time and a quantity, at today, now and 1. The date is added only where
 * the article's ledger asset, read when the dialog opens, still has its quantity; otherwise a warning shows for
 * 5 seconds. A click outside does not close it; Escape, the × and Cancel close it without adding.
 */
@Component({
  selector: 'app-add-date-dialog',
  templateUrl: './add-date-dialog.component.html',
  styleUrl: './add-date-dialog.component.scss',
  imports: [
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    ButtonComponent,
    DateFieldsComponent,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class AddDateDialogComponent implements OnInit {
  private readonly data = inject<AddDateData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<ScheduleDateChange | false>>(DialogRef);
  private readonly assets = inject(AssetsService);
  private readonly helper = inject(HelperService);
  private readonly i18n = inject(ArticlesTranslationPipe);

  protected readonly form: ScheduleDateForm = AddDateDialogComponent.startingForm();
  private asset: LedgerAsset | null = null;
  protected readonly warning = signal<string | null>(null);
  private warningTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.warningTimer));
  }

  /** Today, the current time for the start and the end, and 1 */
  private static startingForm(): ScheduleDateForm {
    const now = new Date();
    const time = (): TimeStruct => ({hour: now.getHours(), minute: now.getMinutes(), second: 0});
    return new FormGroup({
      day: new FormControl<DateStruct | string | null>({year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate()}),
      from: new FormControl<TimeStruct | null>(time()),
      till: new FormControl<TimeStruct | null>(time()),
      quantity: new FormControl<number | null>(1),
    });
  }

  async ngOnInit(): Promise<void> {
    if (!this.data.assetId) return;
    this.asset = (await this.assets.get<LedgerAsset>(this.data.assetId))?.payload ?? null;
  }

  /** Adds the date where the asset's amount allows it; without the asset nothing is added */
  protected add(): void {
    if (!this.asset) return;
    const room = scheduleRoom(this.asset, this.data.dates);
    const quantity = this.form.controls.quantity.value ?? 0;
    if (quantity <= room) {
      this.dialogRef.close(scheduleDateChange(this.form, this.helper));
      return;
    }
    clearTimeout(this.warningTimer);
    this.warning.set(`${this.i18n.transform('not_enough_assets_to_issue_schedule')} ${room}`);
    this.warningTimer = setTimeout(() => this.warning.set(null), WARNING_MS);
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }
}
