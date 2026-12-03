import {DialogRef} from '@angular/cdk/dialog';
import {Component, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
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
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {CalendarTime} from '../../offers.types';
import {OfferArticleCallsService} from '../offer-article-calls.service';

export interface AddTimeData {
  calendarId: string;
  /** The weekday in lower case, `monday` to `sunday` */
  weekday: string;
  /** The time being changed; none for a new one */
  time?: CalendarTime;
}

/** How a booking dialog closed: by a click outside or Escape (the old dismiss), after which nothing is read again */
export const CLOSED_OUTSIDE = 'outside';
export type BookingDialogResult = boolean | typeof CLOSED_OUTSIDE | undefined;

/** A time as the calendar keeps it: two-digit hours, ":" and two-digit minutes */
export function calendarTimeText(time: {hour: number, minute: number}): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${two(time.hour)}:${two(time.minute)}`;
}

/** A kept time (`09:30`) for the hour and minute pickers */
function pickerTime(text: string): TimeStruct {
  return {hour: parseInt(text.substring(0, 2), 10), minute: parseInt(text.substring(3, 5), 10), second: 0};
}

/**
 * The dialog that adds a time to a weekday of the booking calendar, or changes one: "Time from:" and "Time to:", at
 * 00:00 or at the time being changed. "Save" is off while a time is incomplete; it sends the time and closes, whatever
 * the answer, without a notice. Closes with `true` by Save, `false` by Cancel, nothing by the × and `'outside'` by a
 * click outside or Escape.
 */
@Component({
  selector: 'app-add-time-dialog',
  templateUrl: './add-time-dialog.component.html',
  styleUrl: './add-time-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    TimepickerComponent,
    ButtonComponent,
    PromiseButtonDirective,
    OffersTranslationPipe,
  ],
})
export class AddTimeDialogComponent {
  protected readonly data = inject<AddTimeData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<BookingDialogResult>>(DialogRef);
  private readonly calls = inject(OfferArticleCallsService);

  protected readonly form = new FormGroup({
    from: new FormControl<TimeStruct | null>(this.data.time ? pickerTime(this.data.time.from) : {hour: 0, minute: 0, second: 0},
      Validators.required),
    till: new FormControl<TimeStruct | null>(this.data.time ? pickerTime(this.data.time.to) : {hour: 0, minute: 0, second: 0},
      Validators.required),
  });
  protected readonly savePromise = signal<Promise<void> | null>(null);

  constructor() {
    // A click outside and Escape close it without the calendar being read again (the old dialog's dismiss)
    this.dialogRef.disableClose = true;
    this.dialogRef.backdropClick.pipe(takeUntilDestroyed()).subscribe(() => this.dialogRef.close(CLOSED_OUTSIDE));
    this.dialogRef.keydownEvents.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.key === 'Escape') this.dialogRef.close(CLOSED_OUTSIDE);
    });
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }

  /** Adds the time after the weekday's times, or puts it in place of the time being changed */
  private async store(): Promise<void> {
    const {from, till} = this.form.getRawValue();
    if (!from || !till) return;
    const newTime: CalendarTime = {from: calendarTimeText(from), to: calendarTimeText(till)};
    const {calendarId, weekday, time} = this.data;
    const change = time ? {newTime, weekday, time} : {newTime, weekday};
    try {
      await this.calls.updateCalendar(calendarId, change);
    } catch {
      // The dialog closes whatever the answer
    }
    this.dialogRef.close(true);
  }
}
