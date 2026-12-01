import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  CheckboxComponent,
  DatepickerComponent,
  DateStruct,
  FormFieldComponent,
  LabelComponent,
  TimepickerComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {HelperService, TimeFormat} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AvailabilityPeriod, ArticleAvailability} from '../../articles.types';

/**
 * The date availability as the tab sends it back: as it was read where it had a start or an end, else cleared; an
 * end it did not have is sent empty
 */
export function passedDate(date: AvailabilityPeriod | undefined): AvailabilityPeriod {
  if (!date?.from && !date?.till) return {from: null, till: null};
  return {from: date.from || null, till: date.till || null};
}

function isDay(value: unknown): value is DateStruct {
  return !!value && typeof value === 'object' && !!(value as DateStruct).year;
}

/**
 * The Availability tab, for `articles:role#availability`: the article's general availability, a start and an end
 * each with a date and a time, switched on and off by "General".
 */
@Component({
  selector: 'app-article-availability',
  templateUrl: './article-availability.component.html',
  styleUrl: './article-availability.component.scss',
  imports: [
    CardComponent,
    ReactiveFormsModule,
    CheckboxComponent,
    FormFieldComponent,
    LabelComponent,
    DatepickerComponent,
    TimepickerComponent,
    ButtonComponent,
    PromiseButtonDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticleAvailabilityComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly helper = inject(HelperService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  private readonly articleId = articleIdOf(this.route);
  protected readonly article = signal<Article | null>(null);
  /** "General": the range is used */
  protected readonly general = signal(false);
  protected readonly form = new FormGroup({
    fromDate: new FormControl<DateStruct | string | null>(null),
    fromTime: new FormControl<TimeFormat | null>(null),
    tillDate: new FormControl<DateStruct | string | null>(null),
    tillTime: new FormControl<TimeFormat | null>(null),
  });
  /** Off for an article whose availability has no range, as the old tab had it */
  protected readonly saveDisabled = computed(() => {
    const availability = this.article()?.availability;
    return !!availability && !availability.range;
  });
  protected readonly savePromise = signal<Promise<void> | null>(null);

  async ngOnInit(): Promise<void> {
    if (!this.articleId) return;
    const result = await this.articles.get(this.articleId);
    if (!result?.success || !result.payload) return;
    const article = result.payload;
    const range: AvailabilityPeriod | undefined = article.availability?.range;
    if (range?.from || range?.till) {
      this.form.setValue({
        fromDate: this.helper.dateForDatepicker(range.from as Date),
        fromTime: this.helper.timeForTimepicker(range.from),
        tillDate: this.helper.dateForDatepicker(range.till as Date),
        tillTime: this.helper.timeForTimepicker(range.till),
      });
      this.general.set(true);
    }
    this.article.set(article);
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.autoLanguage.transform(article.name),
      link: ARTICLES_URL,
    });
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  /** The availability to save: each end of the range with a date at the time chosen, midnight without one */
  private availability(): ArticleAvailability {
    const {fromDate, fromTime, tillDate, tillTime} = this.form.getRawValue();
    const general = this.general();
    return {
      range: {
        from: general && isDay(fromDate) ? this.helper.toDBDate({...fromDate, ...fromTime}) : null,
        till: general && isDay(tillDate) ? this.helper.toDBDate({...tillDate, ...tillTime}) : null,
      },
      date: passedDate(this.article()?.availability?.date),
    };
  }

  private async store(): Promise<void> {
    const article = this.article();
    if (!article) return;
    const result = await this.articles.saveAvailability(article._id, this.availability());
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.i18n.transform(result?.error));
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('availability_added'));
  }
}
