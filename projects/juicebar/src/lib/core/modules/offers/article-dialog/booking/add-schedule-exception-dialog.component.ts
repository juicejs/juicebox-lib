import {DialogRef} from '@angular/cdk/dialog';
import {Component, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ButtonComponent,
  CalendarComponent,
  DIALOG_DATA,
  DateStruct,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  TimepickerComponent,
  TimeStruct,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {CalendarException} from '../../offers.types';
import {OfferArticleCallsService} from '../offer-article-calls.service';
import {BookingDialogResult, calendarTimeText, CLOSED_OUTSIDE} from './add-time-dialog.component';

export interface AddScheduleExceptionData {
  calendarId: string;
}

/** The exception "Create" sends: the day at midnight, the times as `HH:MM`, and the description */
export function exceptionToSend(day: DateStruct, from: TimeStruct, to: TimeStruct, description: string | null): CalendarException {
  return {
    date: new Date(day.year, day.month - 1, day.day),
    time: {from: calendarTimeText(from), to: calendarTimeText(to)},
    description,
  };
}

/**
 * The dialog that adds an exception to the booking calendar: a day on a calendar showing the current month, a start and
 * an end time at 00:00 and a description. "Create" is off until a day is chosen and while a time is incomplete. Saved,
 * a notice shows and it closes with `true`; refused, a notice shows and it stays open. Closes with `false` by Cancel,
 * nothing by the × and `'outside'` by a click outside or Escape.
 */
@Component({
  selector: 'app-add-schedule-exception-dialog',
  templateUrl: './add-schedule-exception-dialog.component.html',
  styleUrl: './add-schedule-exception-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    CalendarComponent,
    TimepickerComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ButtonComponent,
    PromiseButtonDirective,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class AddScheduleExceptionDialogComponent {
  private readonly data = inject<AddScheduleExceptionData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<BookingDialogResult>>(DialogRef);
  private readonly calls = inject(OfferArticleCallsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);

  /** The calendar shows the current month, with no day chosen */
  protected readonly startDate = new Date();
  protected readonly form = new FormGroup({
    date: new FormControl<DateStruct | null>(null, Validators.required),
    time_from: new FormControl<TimeStruct | null>({hour: 0, minute: 0, second: 0}, Validators.required),
    time_to: new FormControl<TimeStruct | null>({hour: 0, minute: 0, second: 0}, Validators.required),
    description: new FormControl<string | null>(null),
  });
  protected readonly createPromise = signal<Promise<void> | null>(null);

  constructor() {
    // A click outside and Escape close it without the calendar being read again (the old dialog's dismiss)
    this.dialogRef.disableClose = true;
    this.dialogRef.backdropClick.pipe(takeUntilDestroyed()).subscribe(() => this.dialogRef.close(CLOSED_OUTSIDE));
    this.dialogRef.keydownEvents.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.key === 'Escape') this.dialogRef.close(CLOSED_OUTSIDE);
    });
  }

  protected create(): void {
    this.createPromise.set(this.store());
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  private async store(): Promise<void> {
    const {date, time_from, time_to, description} = this.form.getRawValue();
    if (!date || !time_from || !time_to) return;
    const exception = exceptionToSend(date, time_from, time_to, description);
    const result = await this.calls.updateCalendar(this.data.calendarId, {exception}).catch(() => null);
    if (result?.success) {
      this.juicebox.showToast('success', this.i18n.transform('booking_success'));
      this.dialogRef.close(true);
    } else {
      this.juicebox.showToast('error', this.i18n.transform('booking_error'));
    }
  }
}
