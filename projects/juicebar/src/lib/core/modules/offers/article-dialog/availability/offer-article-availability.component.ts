import {Component, forwardRef, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {
  CheckboxComponent,
  DatepickerComponent,
  DateStruct,
  FormFieldComponent,
  LabelComponent,
  TimepickerComponent,
} from '../../../../../ui-components';
import {HelperService, TimeFormat} from '../../../../shared/services/helper.service';
import {passedDate} from '../../../articles/details/availability/article-availability.component';
import {ArticleAvailability, AvailabilityPeriod} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {OfferArticleCallsService} from '../offer-article-calls.service';

/** The form's ends of the general availability */
export interface RangeValues {
  fromDate: DateStruct | string | null;
  fromTime: TimeFormat | null;
  tillDate: DateStruct | string | null;
  tillTime: TimeFormat | null;
}

function isDay(value: unknown): value is DateStruct {
  return !!value && typeof value === 'object' && !!(value as DateStruct).year;
}

/**
 * What the dialog's "Save" sends: with "General" ticked each end of the range whose date is given at the time chosen
 * (midnight without one), else empty; the date availability passed back as it was read
 */
export function availabilityToSend(general: boolean, range: RangeValues, date: AvailabilityPeriod | undefined,
                                   helper: HelperService): ArticleAvailability {
  const {fromDate, fromTime, tillDate, tillTime} = range;
  return {
    range: {
      from: general && isDay(fromDate) ? helper.toDBDate({...fromDate, ...fromTime}) : null,
      till: general && isDay(tillDate) ? helper.toDBDate({...tillDate, ...tillTime}) : null,
    },
    date: passedDate(date),
  };
}

/**
 * The Availability tab of "Edit article", for `articles:role#availability`: the article's general availability, a
 * start and an end each with a date and a time, switched by "General". The dialog's "Save" sends it with the date
 * availability as read, through the offers service, without a notice. It reads the dialog's article each time it opens.
 */
@Component({
  selector: 'app-offer-article-availability',
  templateUrl: './offer-article-availability.component.html',
  styleUrl: './offer-article-availability.component.scss',
  imports: [
    ReactiveFormsModule,
    CheckboxComponent,
    FormFieldComponent,
    LabelComponent,
    DatepickerComponent,
    TimepickerComponent,
    OffersTranslationPipe,
  ],
  providers: [
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleAvailabilityComponent)},
  ],
})
export class OfferArticleAvailabilityComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly calls = inject(OfferArticleCallsService);
  private readonly helper = inject(HelperService);

  /** "General": the range is used */
  protected readonly general = signal(false);
  /** Without a range: no dates, and the times at 00:00 */
  protected readonly form = new FormGroup({
    fromDate: new FormControl<DateStruct | string | null>(null),
    fromTime: new FormControl<TimeFormat | null>({hour: 0, minute: 0, second: 0}),
    tillDate: new FormControl<DateStruct | string | null>(null),
    tillTime: new FormControl<TimeFormat | null>({hour: 0, minute: 0, second: 0}),
  });

  ngOnInit(): void {
    const article = this.context.article();
    const range: AvailabilityPeriod | undefined = article?.availability?.range;
    if (range?.from || range?.till) {
      // An end the range lacks shows no date and no time
      this.form.setValue({
        fromDate: this.helper.dateForDatepicker(range.from as Date),
        fromTime: this.helper.timeForTimepicker(range.from),
        tillDate: this.helper.dateForDatepicker(range.till as Date),
        tillTime: this.helper.timeForTimepicker(range.till),
      });
      this.general.set(true);
    }
  }

  async save(): Promise<void> {
    const article = this.context.article();
    if (!article) return;
    const availability = availabilityToSend(this.general(), this.form.getRawValue(), article.availability?.date, this.helper);
    // No notice, and a refusal is not reported; the article is not read again
    await this.calls.postAvailability(article._id, availability).catch(() => undefined);
  }
}
