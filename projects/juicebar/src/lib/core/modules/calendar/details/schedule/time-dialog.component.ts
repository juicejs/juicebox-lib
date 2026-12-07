import {DialogRef} from '@angular/cdk/dialog';
import {Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ButtonComponent,
  DIALOG_DATA,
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
import {CalendarTime, CalendarUpdate, Weekday} from '../../calendar.types';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {calendarTimeText, midnight, pickerTime} from './calendar-times';

/** What the Schedule tab gives the dialog */
export interface TimeDialogData {
  calendarId: string;
  weekday: Weekday;
  /** The time being changed, as listed; none for a new one */
  time?: CalendarTime;
}

/** Sent nothing: the backend gave no answer */
const NO_ANSWER = Symbol('no answer');

/**
 * "Add Time - <day>" or "Edit Time - <day>": "Time from:" and "Time to:", at 00:00 or at the time being changed, and the
 * slot's size and volume. "Save" is off while a time is incomplete and sends it without another check; a success
 * closes the dialog with `true`, an answer that is not one shows "Invalid times" and the dialog stays open, and where
 * no answer comes it stays open as it is. "Cancel" (`false`), the ×, a click outside and Escape close it without sending.
 */
@Component({
  selector: 'app-calendar-time-dialog',
  templateUrl: './time-dialog.component.html',
  styleUrl: './time-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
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
export class TimeDialogComponent {
  protected readonly data = inject<TimeDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  private readonly calendars = inject(CalendarService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(CalendarTranslationPipe);

  protected readonly form = new FormGroup({
    from: new FormControl<TimeStruct | null>(this.data.time ? pickerTime(this.data.time.from) : midnight(), Validators.required),
    till: new FormControl<TimeStruct | null>(this.data.time ? pickerTime(this.data.time.to) : midnight(), Validators.required),
    size: new FormControl<number | null>(this.data.time?.size ?? null),
    volume: new FormControl<number | null>(this.data.time?.volume ?? null),
  });
  protected readonly savePromise = signal<Promise<void> | null>(null);

  save(): void {
    this.savePromise.set(this.store());
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  /**
   * `newTime` with the weekday, or `editTime` with the weekday and the time as listed: the from and the to as `HH:MM`,
   * the size and the volume as entered. A from after its to is sent as it is.
   */
  private async store(): Promise<void> {
    const {from, till} = this.form.getRawValue();
    if (!from || !till) return;
    const {calendarId, weekday, time} = this.data;
    const entered: CalendarTime = {
      from: calendarTimeText(from),
      to: calendarTimeText(till),
      ...this.entered('size'),
      ...this.entered('volume'),
    };
    const change: CalendarUpdate = time
      ? {_id: calendarId, editTime: entered, weekday, time}
      : {_id: calendarId, newTime: entered, weekday};
    const result: Result | false | null | typeof NO_ANSWER = await this.calendars.update(change).catch(() => NO_ANSWER);
    // No answer: the dialog stays open as it is, "Save" on again
    if (result === NO_ANSWER) return;
    if (result && result.success) {
      this.dialogRef.close(true);
      return;
    }
    this.juicebox.showToast('error', this.i18n.transform('invalid_times'));
  }

  /** A number as entered, empty (null) where the field was cleared; left out where it holds nothing and was never changed */
  private entered(field: 'size' | 'volume'): Partial<CalendarTime> {
    const control = this.form.controls[field];
    return control.dirty || control.value != null ? {[field]: control.value} : {};
  }
}
