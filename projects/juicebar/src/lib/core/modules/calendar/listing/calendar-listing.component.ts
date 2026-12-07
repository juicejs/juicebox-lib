import {Component, inject, OnInit, signal} from '@angular/core';
import {Router, RouterLink} from '@angular/router';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  CompactRowDefDirective,
  DataTableComponent,
  DialogService,
  IconComponent,
  PageEvent,
  TooltipDirective,
} from '../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {injectListingPane, injectListingState} from '../../../shared/components/listing-pane/listing-pane';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {CALENDAR_URL} from '../calendar-shared';
import {CalendarService} from '../calendar.service';
import {Calendar} from '../calendar.types';
import {CalendarCreateDialogComponent, CLOSED_OUTSIDE, CreateCalendarResult} from '../create/calendar-create-dialog.component';
import {CalendarTranslationPipe} from '../i18n/calendar.translation';

const DETAILS_URL = `${CALENDAR_URL}/details`;
/** The page sizes to choose from under the pagination; the first is chosen at first */
const PAGE_SIZES = [10, 20, 30, 50];
/** Where the listing keeps the page it showed last: it comes back to it from a calendar, the compact list starts on it */
const STATE_KEY = 'calendar';

/** What the listing comes back to from a calendar: the page and the page size */
interface ListingState {
  page: number;
  pageSize: number;
}

/**
 * The calendars, page by page, by their name, in the order the backend answers. "Create" opens the create dialog; each
 * row deletes its calendar after a question, and a click opens it on its Options tab. Next to an open calendar it is
 * the compact list.
 */
@Component({
  selector: 'app-calendar-listing',
  templateUrl: './calendar-listing.component.html',
  styleUrl: './calendar-listing.component.scss',
  imports: [
    RouterLink,
    DataTableComponent,
    CellDefDirective,
    CompactRowDefDirective,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    CalendarTranslationPipe,
  ],
  providers: [CalendarTranslationPipe],
})
export class CalendarListingComponent implements OnInit {
  /** Set when this is the compact list next to an open calendar, not the page itself */
  protected readonly pane = injectListingPane();
  private readonly listingState = injectListingState<ListingState>(STATE_KEY);
  private readonly service = inject(CalendarService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);
  private readonly i18n = inject(CalendarTranslationPipe);

  protected readonly detailsUrl = DETAILS_URL;
  protected readonly pageSizes = PAGE_SIZES;
  protected readonly page = signal(1);
  protected readonly pageSize = signal(PAGE_SIZES[0]);
  protected readonly count = signal(0);
  protected readonly rows = signal<Calendar[]>([]);
  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  /** "Name" and "Action"; neither sorts */
  protected readonly columns: ColumnConfig[] = [
    {key: 'name', label: this.label('name')},
    {key: 'actions', label: this.label('action'), width: '96px', align: 'right', ellipsis: false},
  ];

  async ngOnInit(): Promise<void> {
    // Back from a calendar, and in the compact list next to one: the page and the size the listing showed last
    const restored = this.listingState.restore();
    if (restored) {
      this.page.set(restored.page);
      this.pageSize.set(restored.pageSize);
    }
    if (!this.pane) {
      this.juicebox.navigationEvent({
        location: this.label('calendar'),
        subject: this.label('calendar_listing'),
        link: '',
      });
      // On for every staff member who sees the listing
      this.juicebox.setActionButtons([{
        title: this.label('create'),
        type: 'btn-primary',
        icon: 'add',
        callback: () => this.create(),
      }]);
    }
    await this.fetch();
  }

  /** Another page reads that page; another page size reads the first page with it */
  protected onPage(event: PageEvent): void {
    if (event.pageSize !== this.pageSize()) {
      this.pageSize.set(event.pageSize);
      this.page.set(1);
    } else {
      this.page.set(event.pageIndex + 1);
    }
    void this.fetch();
  }

  /** A calendar opens on its Options tab */
  protected open(row: Calendar): void {
    void this.router.navigate([DETAILS_URL, row._id]);
  }

  /**
   * "Are you sure you want to Delete Calendar?"; "Ok" deletes it and, whatever the backend answers, reads the listing
   * again on its page with the size chosen. No notice shows (a missing permission shows as every refusal for one does).
   */
  protected delete(row: Calendar): void {
    const data: ConfirmationDialogData = {
      action: this.label('delete'),
      subject: this.label('calendar'),
      destructive: true,
    };
    this.dialog
      .open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {data})
      .closed.subscribe(async confirmed => {
        if (!confirmed) return;
        await this.service.delete(row._id).catch(() => null);
        await this.fetch();
      });
  }

  /** The create dialog; closed by a button or its ×, the listing is read again on its page with the size chosen */
  private create(): void {
    this.dialog
      .open<CalendarCreateDialogComponent, undefined, CreateCalendarResult>(CalendarCreateDialogComponent)
      .closed.subscribe(result => {
        if (result !== CLOSED_OUTSIDE) void this.fetch();
      });
  }

  /** The page shown with the size chosen and empty options; a refusal leaves the listing as it is */
  private async fetch(): Promise<void> {
    const request = ++this.request;
    const pageSize = this.pageSize();
    this.listingState.save({page: this.page(), pageSize});
    const result = await this.service.fetch(this.page() - 1, pageSize, {}).catch(() => null);
    if (request !== this.request || !result?.success) return;
    const items = result.payload?.items ?? [];
    const count = result.payload?.count ?? 0;
    // Fewer calendars than the page shown: the last page
    const lastPage = Math.max(Math.ceil(count / pageSize), 1);
    if (!items.length && this.page() > lastPage) {
      this.page.set(lastPage);
      return this.fetch();
    }
    this.rows.set(items);
    this.count.set(count);
  }

  private label(key: string): string {
    return String(this.i18n.transform(key));
  }
}
