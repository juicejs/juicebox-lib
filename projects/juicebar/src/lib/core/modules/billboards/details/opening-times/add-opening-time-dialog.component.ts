import {DialogRef} from '@angular/cdk/dialog';
import {Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ButtonComponent,
  DIALOG_DATA,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  TimepickerComponent,
  TimeStruct,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {BillboardsService} from '../../billboards.service';
import {BillboardOpeningTime} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {openingTimeText, pickerTime} from './opening-times';

/** What the opening times give the dialog */
export interface OpeningTimeDialogData {
  billboardId: string;
  /** The weekday in lower case, `monday` to `sunday` */
  weekday: string;
  /** The time being changed, as listed; none for a new one */
  time?: BillboardOpeningTime;
}

const MIDNIGHT: TimeStruct = {hour: 0, minute: 0, second: 0};

/**
 * "Add Time - <day>" or "Edit Time - <day>": "Time from:" and "Time to:", at 00:00 or at the time being changed. "Save"
 * sends the time without checking it; a success closes the dialog with `true`, anything else shows the error and the
 * dialog stays open. "Cancel", the ×, a click outside and Escape close it without sending.
 */
@Component({
  selector: 'app-add-opening-time-dialog',
  templateUrl: './add-opening-time-dialog.component.html',
  styleUrl: './add-opening-time-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    TimepickerComponent,
    ButtonComponent,
    PromiseButtonDirective,
    BillboardsTranslationPipe,
  ],
  providers: [BillboardsTranslationPipe],
})
export class AddOpeningTimeDialogComponent {
  protected readonly data = inject<OpeningTimeDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  private readonly billboards = inject(BillboardsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(BillboardsTranslationPipe);

  protected readonly form = new FormGroup({
    from: new FormControl<TimeStruct | null>(this.data.time ? pickerTime(this.data.time.from) : MIDNIGHT, Validators.required),
    till: new FormControl<TimeStruct | null>(this.data.time ? pickerTime(this.data.time.to) : MIDNIGHT, Validators.required),
  });
  protected readonly savePromise = signal<Promise<void> | null>(null);

  save(): void {
    this.savePromise.set(this.store());
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  /**
   * `newTime` with the weekday, or `editTime` with the weekday and the time as listed; both times as `HH:MM`. An edited
   * time carries its `size` and `volume` back as they were read; a new one sends them empty.
   */
  private async store(): Promise<void> {
    const {from, till} = this.form.getRawValue();
    if (!from || !till) return;
    const {billboardId, weekday, time} = this.data;
    const date: BillboardOpeningTime = {
      from: openingTimeText(from),
      to: openingTimeText(till),
      size: time?.size,
      volume: time?.volume,
    };
    const change = time ? {editTime: date, weekday, time} : {newTime: date, weekday};
    const result = await this.billboards.manageOpeningTimes(billboardId, change).catch(() => null);
    if (result?.success) {
      this.dialogRef.close(true);
      return;
    }
    // The answer's error; the dictionary's "Error" where none came back
    this.juicebox.showToast('error', result?.error || this.i18n.transform('error'));
  }
}
