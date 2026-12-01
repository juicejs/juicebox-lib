import {Component, input} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {
  DatepickerComponent,
  DateStruct,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  TimepickerComponent,
  TimeStruct,
} from '../../../../../ui-components';
import {DateFormat, HelperService} from '../../../../shared/services/helper.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ScheduleDateChange} from './article-schedule.component';

/** A scheduled date's fields: its day, its start and end time on that day, and its quantity */
export type ScheduleDateForm = FormGroup<{
  day: FormControl<DateStruct | string | null>;
  from: FormControl<TimeStruct | null>;
  till: FormControl<TimeStruct | null>;
  quantity: FormControl<number | null>;
}>;

/** The date the fields give: its start and its end on the day chosen, at the times chosen */
export function scheduleDateChange(form: ScheduleDateForm, helper: HelperService): ScheduleDateChange {
  const {day, from, till, quantity} = form.getRawValue();
  const dayParts = typeof day === 'object' ? day : null;
  return {
    from: helper.toDBDate({...dayParts, ...from} as DateFormat),
    till: helper.toDBDate({...dayParts, ...till} as DateFormat),
    quantity,
  };
}

/** "From:" with a day and a start time, "Till:" with an end time on the same day, and "Quantity:" */
@Component({
  selector: 'app-schedule-date-fields',
  templateUrl: './date-fields.component.html',
  styleUrl: './date-fields.component.scss',
  imports: [
    ReactiveFormsModule,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    DatepickerComponent,
    TimepickerComponent,
    ArticlesTranslationPipe,
  ],
})
export class DateFieldsComponent {
  readonly form = input.required<ScheduleDateForm>();
}
