import {Component, computed, input, output, signal} from '@angular/core';
import {TooltipDirective} from '../../../../../ui-components';
import {monthWeeks, weekdayNames} from './calendar-layout';
import {CalendarBooking} from './calendar-view.types';

/**
 * The month view: the month's whole weeks from Sunday under the weekday names in full. Each day shows its number and,
 * where it has bookings, their count and a dot per booking; the days of the months before and after are dimmed, today
 * is shaded, the weekend's numbers are red. Hovering a dot shows the booking's title and shades every day holding it;
 * a click on a dot asks for the booking dialog. A click on a day does nothing.
 */
@Component({
  selector: 'app-calendar-month-view',
  templateUrl: './calendar-month-view.component.html',
  styleUrl: './calendar-month-view.component.scss',
  imports: [TooltipDirective],
})
export class CalendarMonthViewComponent {
  readonly viewDate = input.required<Date>();
  readonly bookings = input.required<readonly CalendarBooking[]>();
  readonly today = input.required<Date>();
  readonly locale = input.required<string>();
  /** The month's title, naming the grid for a screen reader */
  readonly label = input('');
  readonly bookingClicked = output<CalendarBooking>();

  protected readonly weekdays = computed(() => weekdayNames(this.viewDate(), this.locale()));
  private readonly weeks = computed(() => monthWeeks(this.viewDate(), this.bookings(), this.today(), this.locale()));
  /** The booking whose dot the pointer is on */
  protected readonly hovered = signal<CalendarBooking | null>(null);
  /** The weeks, each day marked where it holds the booking hovered */
  protected readonly rows = computed(() => {
    const hovered = this.hovered();
    return this.weeks().map(week => ({
      key: week.key,
      days: week.days.map(day => ({...day, highlighted: hovered !== null && day.bookings.includes(hovered)})),
    }));
  });
}
