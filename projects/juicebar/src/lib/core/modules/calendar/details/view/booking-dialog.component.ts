import {DialogRef} from '@angular/cdk/dialog';
import {Location} from '@angular/common';
import {Component, inject} from '@angular/core';
import {Router} from '@angular/router';
import {
  ButtonComponent,
  DIALOG_DATA,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
} from '../../../../../ui-components';
import {CalendarTranslationPipe} from '../../i18n/calendar.translation';
import {bookingMoment} from './calendar-layout';
import {BookingDialogData} from './calendar-view.types';

/**
 * "Booking": one booking's name, start, end and, where it has one, description, none of which can be changed; an empty
 * value shows its label as a placeholder. Where the booking has a customer, "Open customer" opens the customer's page
 * in a new browser tab and the dialog stays open. The View tab opens it, and project modules open it for their own
 * bookings with `DialogService.open(BookingDialogComponent, {data: {title, start, end, description, entity_id}})`. It
 * reads nothing; "Close", the ×, a click outside and Escape close it.
 */
@Component({
  selector: 'app-booking-dialog',
  templateUrl: './booking-dialog.component.html',
  styleUrl: './booking-dialog.component.scss',
  imports: [
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ButtonComponent,
    CalendarTranslationPipe,
  ],
  providers: [CalendarTranslationPipe],
})
export class BookingDialogComponent {
  private readonly data = inject<BookingDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject(DialogRef);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  protected readonly title = this.data.title ?? '';
  /** Such as "4.12.2026 09:05", in the browser's time zone */
  protected readonly start = bookingMoment(this.data.start);
  protected readonly end = bookingMoment(this.data.end);
  protected readonly description = this.data.description ?? '';
  protected readonly customerId = this.data.entity_id ?? '';

  protected close(): void {
    this.dialogRef.close();
  }

  /** The customer's page under the app's own address, in a new tab, as the commerce module's "Open customer" */
  protected openCustomer(): void {
    if (!this.customerId) return;
    const url = this.router.serializeUrl(this.router.createUrlTree(['/main/entities/details', this.customerId]));
    window.open(this.location.prepareExternalUrl(url), '_blank');
  }
}
