import {DatePipe} from '@angular/common';
import {Component, computed, forwardRef, inject, signal} from '@angular/core';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogService,
  IconComponent,
  SortState,
  TooltipDirective,
} from '../../../../../ui-components';
import {ArticlesService} from '../../../articles/articles.service';
import {ScheduleDate} from '../../../articles/articles.types';
import {AddDateData, AddDateDialogComponent} from '../../../articles/details/schedule/add-date-dialog.component';
import {
  ScheduleDateChange,
  scheduleDates,
  ScheduleUpdate,
} from '../../../articles/details/schedule/article-schedule.component';
import {EditDateDialogComponent} from '../../../articles/details/schedule/edit-date-dialog.component';
import {sortRows} from '../../../articles/table-sort';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';

/**
 * The Schedule tab of "Edit article", for an article of type `schedule`: the dates of the dialog's article, all on one
 * page in the schedule's order. A date is added in the articles module's "Add date", changed in its "Edit date" and
 * deleted at once; each change goes to the articles module's schedule route, and the schedule it answers replaces the
 * dates shown and the dialog's article's schedule. No notice shows; the dialog has no "Save" here.
 */
@Component({
  selector: 'app-offer-article-schedule',
  templateUrl: './offer-article-schedule.component.html',
  styleUrl: './offer-article-schedule.component.scss',
  imports: [DataTableComponent, CellDefDirective, ButtonComponent, IconComponent, TooltipDirective, DatePipe, OffersTranslationPipe],
  providers: [
    OffersTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleScheduleComponent)},
  ],
})
export class OfferArticleScheduleComponent implements ArticleDialogTab {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly articles = inject(ArticlesService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(OffersTranslationPipe);

  protected readonly dates = signal<ScheduleDate[]>(scheduleDates(this.context.article()?.schedule));
  /** A click on From, Till or Quantity sorts the dates, as the old table's headers did */
  protected readonly sort = signal<SortState>({prop: '', dir: ''});
  protected readonly rows = computed(() => sortRows(this.dates(), this.sort()));
  protected readonly columns: ColumnConfig[] = [
    {key: 'from', label: this.i18n.transform('from'), sortable: true},
    {key: 'till', label: this.i18n.transform('till'), sortable: true},
    {key: 'quantity', label: this.i18n.transform('quantity'), sortable: true},
    {key: 'actions', label: this.i18n.transform('action'), width: '96px', align: 'right', ellipsis: false},
  ];

  /** The dialog shows no "Save" on this tab: each change is sent at once */
  async save(): Promise<void> {}

  /** The articles module's "Add date", which a click outside closes too; an added date goes to the schedule */
  protected addDate(): void {
    const article = this.context.article();
    if (!article) return;
    this.dialog
      .open<AddDateDialogComponent, AddDateData, ScheduleDateChange | false>(AddDateDialogComponent, {
        data: {assetId: article.attributes?.['asset']?._id, dates: this.dates()},
        width: '640px',
      })
      .closed.subscribe(date => {
        if (date) void this.send({add: date});
      });
  }

  /** The articles module's "Edit date" for a date, which a click outside closes too; the change goes to the schedule */
  protected editDate(date: ScheduleDate): void {
    this.dialog
      .open<EditDateDialogComponent, ScheduleDate, ScheduleDateChange | false>(EditDateDialogComponent, {
        data: date,
        width: '640px',
      })
      .closed.subscribe(change => {
        if (change) void this.send({update: change});
      });
  }

  /** Deletes the date at once, without a question */
  protected delete(date: ScheduleDate): void {
    void this.send({delete: date._id!});
  }

  /** Sends one change; the schedule in the answer replaces the dates shown and the dialog's article's schedule */
  private async send(change: ScheduleUpdate): Promise<void> {
    const article = this.context.article();
    if (!article) return;
    const answer = await this.articles.updateSchedule(article._id, change).catch(() => null);
    if (!answer?.schedule) return;
    this.context.article.update(current => current && {...current, schedule: answer.schedule});
    this.dates.set(scheduleDates(answer.schedule));
  }
}
