import {DialogRef} from '@angular/cdk/dialog';
import {Component, computed, inject, signal} from '@angular/core';
import {takeUntilDestroyed, toSignal} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ButtonComponent,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
} from '../../../../ui-components';
import {PromiseButtonDirective} from '../../../shared/directives/PromiseButton';
import {CalendarService} from '../calendar.service';
import {CalendarTranslationPipe} from '../i18n/calendar.translation';

/** The time zones a calendar is created with, in the old order; the first is chosen at first */
export const TIME_ZONES: readonly string[] = ['Europe/Berlin', 'Africa/Casablanca'];

/** How the dialog closed by a click outside or Escape (the old dismiss), after which the listing reads nothing */
export const CLOSED_OUTSIDE = 'outside';
/** `true` by "Create", `false` by "Cancel", nothing by the ×, `'outside'` by a click outside or Escape */
export type CreateCalendarResult = boolean | typeof CLOSED_OUTSIDE | undefined;

/**
 * "Create Calendar": the name and the time zone, both required; "Create" is off while one is missing. "Create" sends
 * them and, once the backend has answered, whatever the answer, closes the dialog without a notice; where the call
 * fails, the dialog stays open and "Create" is on again.
 */
@Component({
  selector: 'app-calendar-create-dialog',
  templateUrl: './calendar-create-dialog.component.html',
  styleUrl: './calendar-create-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    PromiseButtonDirective,
    CalendarTranslationPipe,
  ],
  providers: [CalendarTranslationPipe],
})
export class CalendarCreateDialogComponent {
  private readonly dialogRef = inject<DialogRef<CreateCalendarResult>>(DialogRef);
  private readonly calendars = inject(CalendarService);

  protected readonly zones = TIME_ZONES;
  protected readonly form = new FormGroup({
    name: new FormControl('', {nonNullable: true, validators: Validators.required}),
    zone: new FormControl<string | null>(TIME_ZONES[0], Validators.required),
  });
  private readonly status = toSignal(this.form.statusChanges, {initialValue: this.form.status});
  /** The call runs: "Create" spins and is off */
  protected readonly creating = signal(false);
  /** The name is empty or the zone cleared */
  protected readonly incomplete = computed(() => this.status() !== 'VALID');

  constructor() {
    // A click outside and Escape close it without the listing being read again (the old dialog's dismiss)
    this.dialogRef.disableClose = true;
    this.dialogRef.backdropClick.pipe(takeUntilDestroyed()).subscribe(() => this.dialogRef.close(CLOSED_OUTSIDE));
    this.dialogRef.keydownEvents.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.key === 'Escape') this.dialogRef.close(CLOSED_OUTSIDE);
    });
  }

  /** Sends the name and the zone; closes once answered, stays open where the call fails */
  create(): void {
    if (this.form.invalid || this.creating()) return;
    const {name, zone} = this.form.getRawValue();
    this.creating.set(true);
    this.calendars.create(name, zone).then(
      () => this.dialogRef.close(true),
      () => this.creating.set(false),
    );
  }

  protected cancel(): void {
    this.dialogRef.close(false);
  }
}
