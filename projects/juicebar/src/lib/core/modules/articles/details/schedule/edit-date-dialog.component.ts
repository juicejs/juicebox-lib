import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {Component, inject} from '@angular/core';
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
import {ScheduleDateChange} from './article-schedule.component';
import {ScheduleDate} from '../../articles.types';
import {DateFieldsComponent, ScheduleDateForm, scheduleDateChange} from './date-fields.component';

/**
 * "Edit date": a scheduled date's day, start time, end time and quantity. "Update" gives the changed date with its id,
 * without checking the asset's amount. A click outside does not close it; Escape, the × and Cancel close it unchanged.
 */
@Component({
  selector: 'app-edit-date-dialog',
  templateUrl: './edit-date-dialog.component.html',
  styleUrl: './edit-date-dialog.component.scss',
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
export class EditDateDialogComponent {
  private readonly date = inject<ScheduleDate>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<ScheduleDateChange | false>>(DialogRef);
  private readonly helper = inject(HelperService);

  protected readonly form: ScheduleDateForm = EditDateDialogComponent.formOf(this.date);

  /** The date's day, start time, end time and quantity */
  private static formOf(date: ScheduleDate): ScheduleDateForm {
    const from = new Date(date.from!);
    const till = new Date(date.till!);
    return new FormGroup({
      day: new FormControl<DateStruct | string | null>({year: from.getFullYear(), month: from.getMonth() + 1, day: from.getDate()}),
      from: new FormControl<TimeStruct | null>({hour: from.getHours(), minute: from.getMinutes(), second: 0}),
      till: new FormControl<TimeStruct | null>({hour: till.getHours(), minute: till.getMinutes(), second: 0}),
      quantity: new FormControl<number | null>(date.quantity ?? null),
    });
  }

  protected update(): void {
    this.dialogRef.close({...scheduleDateChange(this.form, this.helper), _id: this.date._id});
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }
}
