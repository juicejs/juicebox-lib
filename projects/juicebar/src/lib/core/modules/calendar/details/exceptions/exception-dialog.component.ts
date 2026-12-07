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
import {Result} from '../../../../shared/types/Result';
import {CalendarService} from '../../calendar.service';
import {CalendarException} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {calendarTimeText, midnight} from '../schedule/calendar-times';

/** What the Exceptions tab gives the dialog */
export interface ExceptionDialogData {
  calendarId: string;
}

/** How the dialog closed by a click outside or Escape (the old dialog's dismiss), after which nothing is read again */
export const CLOSED_OUTSIDE = 'outside';
/** `true` once created, `false` by "Cancel", nothing by the ×, `'outside'` by a click outside or Escape */
export type ExceptionDialogResult = boolean | typeof CLOSED_OUTSIDE | undefined;

/** Sent nothing: the backend gave no answer */
const NO_ANSWER = Symbol('no answer');

/** The exception "Create" sends: 00:00 UTC of the day chosen, the times as `HH:MM`, the description as typed */
export function exceptionToSend(day: DateStruct, from: TimeStruct, to: TimeStruct, description: string | null): CalendarException {
  return {
    date: new Date(Date.UTC(day.year, day.month - 1, day.day)),
    time: {from: calendarTimeText(from), to: calendarTimeText(to)},
    description,
  };
}

/**
 * "Add exception": a day on a calendar showing the current month, "Time from:" and "Time to:" at 00:00, and a
 * description. "Create" is off until a day is chosen and while a time is incomplete, and checks nothing else. Created,
 * "success" shows and the dialog closes with `true`; an answer that is not a success shows "error" and the dialog stays
 * open; where no answer comes, nothing shows and it stays open.
 */
@Component({
  selector: 'app-calendar-exception-dialog',
  templateUrl: './exception-dialog.component.html',
  styleUrl: './exception-dialog.component.scss',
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
    CalendarTranslationPipe,
  ],
  providers: [CalendarTranslationPipe],
})
export class ExceptionDialogComponent {
  private readonly data = inject<ExceptionDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<ExceptionDialogResult>>(DialogRef);
  private readonly calendars = inject(CalendarService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(CalendarTranslationPipe);

  /** The calendar shows the current month, with no day chosen */
  protected readonly startDate = new Date();
  protected readonly form = new FormGroup({
    date: new FormControl<DateStruct | null>(null, Validators.required),
    time_from: new FormControl<TimeStruct | null>(midnight(), Validators.required),
    time_to: new FormControl<TimeStruct | null>(midnight(), Validators.required),
    description: new FormControl<string | null>(null),
  });
  protected readonly createPromise = signal<Promise<void> | null>(null);

  constructor() {
    // A click outside and Escape close it without the tab reading the calendar again (the old dialog's dismiss)
    this.dialogRef.disableClose = true;
    this.dialogRef.backdropClick.pipe(takeUntilDestroyed()).subscribe(() => this.dialogRef.close(CLOSED_OUTSIDE));
    this.dialogRef.keydownEvents.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.key === 'Escape') this.dialogRef.close(CLOSED_OUTSIDE);
    });
  }

  create(): void {
    this.createPromise.set(this.store());
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  private async store(): Promise<void> {
    const {date, time_from, time_to, description} = this.form.getRawValue();
    if (!date || !time_from || !time_to) return;
    const exception = exceptionToSend(date, time_from, time_to, description);
    const result: Result | false | null | typeof NO_ANSWER = await this.calendars
      .update({_id: this.data.calendarId, exception})
      .catch(() => NO_ANSWER);
    // No answer: nothing shows and the dialog stays open
    if (result === NO_ANSWER) return;
    if (result && result.success) {
      this.juicebox.showToast('success', this.i18n.transform('success_as_written'));
      this.dialogRef.close(true);
      return;
    }
    this.juicebox.showToast('error', this.i18n.transform('error_as_written'));
  }
}
