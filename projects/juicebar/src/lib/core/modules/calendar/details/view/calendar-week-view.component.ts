import {Component, computed, input, output} from '@angular/core';
import {TooltipDirective} from '../../../../../ui-components';
import {currentTimeTop, dayColumns, hourLabels} from './calendar-layout';
import {CalendarBooking} from './calendar-view.types';

/**
 * The week view, or the day view for one day: the days as columns (the week's headed by the weekday and the short
 * month and day), the hours "12 AM" to "11 PM" in half-hour rows, each booking a block from its start to its end with
 * its title on one line, overlapping ones side by side, and a red line at the current time in today's column. A click
 * on a block or Enter on it asks for the booking dialog; a click on a heading or an hour does nothing. No booking shows
 * as an all-day one.
 */
@Component({
  selector: 'app-calendar-week-view',
  templateUrl: './calendar-week-view.component.html',
  styleUrl: './calendar-week-view.component.scss',
  imports: [TooltipDirective],
})
export class CalendarWeekViewComponent {
  readonly mode = input.required<'week' | 'day'>();
  readonly viewDate = input.required<Date>();
  readonly bookings = input.required<readonly CalendarBooking[]>();
  readonly today = input.required<Date>();
  /** The current time, given each minute */
  readonly now = input.required<Date>();
  readonly locale = input.required<string>();
  /** The period's title, naming the calendar for a screen reader */
  readonly label = input('');
  readonly bookingClicked = output<CalendarBooking>();

  protected readonly isDay = computed(() => this.mode() === 'day');
  protected readonly hours = computed(() => hourLabels(this.locale()));
  protected readonly columns = computed(() => dayColumns(this.mode(), this.viewDate(), this.bookings(), this.today(), this.locale()));
  /** Today's column, where it is shown, and how far down the current time is */
  protected readonly marker = computed(() => {
    const now = this.now();
    for (const [index, column] of this.columns().entries()) {
      const top = currentTimeTop(column.date, now);
      if (top !== null) return {index, top};
    }
    return null;
  });

  protected openOnEnter(event: Event, booking: CalendarBooking): void {
    event.preventDefault();
    event.stopPropagation();
    this.bookingClicked.emit(booking);
  }
}
