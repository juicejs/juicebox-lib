import {DatePipe} from '@angular/common';
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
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
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {sortRows} from '../../table-sort';
import {AddDateData, AddDateDialogComponent} from './add-date-dialog.component';
import {EditDateDialogComponent} from './edit-date-dialog.component';
import {ScheduleDate, ArticleSchedule} from '../../articles.types';

/** A new or changed date, as the dialogs give it */
export interface ScheduleDateChange {
  _id?: string;
  from: Date;
  till: Date;
  quantity: number;
}

/** What goes to the backend's schedule route: one change */
export type ScheduleUpdate = {add: ScheduleDateChange} | {update: ScheduleDateChange} | {delete: string};

/** A schedule's dates with their start and end as dates */
export function scheduleDates(schedule: ArticleSchedule | null | undefined): ScheduleDate[] {
  return (schedule?.dates ?? []).map(date => ({...date, from: new Date(date.from!), till: new Date(date.till!)}));
}

/**
 * The Schedule tab of an article of type `schedule`: its dates, all on one page. A date is added within what the
 * article's ledger asset holds, changed in "Edit date" and deleted at once; each change goes to the backend's schedule
 * route, and the schedule it answers is shown. No notice shows, and a refusal is not reported.
 */
@Component({
  selector: 'app-article-schedule',
  templateUrl: './article-schedule.component.html',
  styleUrl: './article-schedule.component.scss',
  imports: [DataTableComponent, CellDefDirective, ButtonComponent, IconComponent, TooltipDirective, DatePipe, ArticlesTranslationPipe],
  providers: [ArticlesTranslationPipe],
})
export class ArticleScheduleComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  private readonly article = signal<Article | null>(null);
  protected readonly dates = signal<ScheduleDate[]>([]);
  /** A click on From, Till or Quantity sorts the dates, as the old table's headers did */
  protected readonly sort = signal<SortState>({prop: '', dir: ''});
  protected readonly rows = computed(() => sortRows(this.dates(), this.sort()));
  protected readonly pageSizeOptions: number[] = [];
  protected readonly columns: ColumnConfig[] = [
    {key: 'from', label: this.i18n.transform('from'), sortable: true},
    {key: 'till', label: this.i18n.transform('till'), sortable: true},
    {key: 'quantity', label: this.i18n.transform('quantity'), sortable: true},
    {key: 'actions', label: this.i18n.transform('action'), width: '96px', align: 'right', ellipsis: false},
  ];

  async ngOnInit(): Promise<void> {
    const id = articleIdOf(this.route);
    if (!id) return;
    const result = await this.articles.get(id);
    if (!result?.success || !result.payload) return;
    const article = result.payload;
    this.article.set(article);
    this.dates.set(scheduleDates(article.schedule));
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.autoLanguage.transform(article.name),
      link: ARTICLES_URL,
    });
  }

  /** "Add date"; an added date goes to the schedule */
  protected addDate(): void {
    const article = this.article();
    if (!article) return;
    this.dialog
      .open<AddDateDialogComponent, AddDateData, ScheduleDateChange>(AddDateDialogComponent, {
        data: {assetId: article.attributes?.['asset']?._id, dates: this.dates()},
        width: '640px',
        disableClose: true,
      })
      .closed.subscribe(date => {
        if (date) void this.send({add: date});
      });
  }

  /** "Edit date" for a date; the changed date goes to the schedule */
  protected editDate(date: ScheduleDate): void {
    this.dialog
      .open<EditDateDialogComponent, ScheduleDate, ScheduleDateChange>(EditDateDialogComponent, {
        data: date,
        width: '640px',
        disableClose: true,
      })
      .closed.subscribe(change => {
        if (change) void this.send({update: change});
      });
  }

  /** Deletes the date at once, without a question */
  protected delete(date: ScheduleDate): void {
    if (date._id) void this.send({delete: date._id});
  }

  /** Sends one change for the article's own id; the schedule in the answer replaces the dates shown */
  private async send(change: ScheduleUpdate): Promise<void> {
    const article = this.article();
    if (!article) return;
    const answer = await this.articles.updateSchedule(article._id, change).catch(() => null);
    if (!answer?.schedule) return;
    this.article.update(current => current && {...current, schedule: answer.schedule});
    this.dates.set(scheduleDates(answer.schedule));
  }
}
