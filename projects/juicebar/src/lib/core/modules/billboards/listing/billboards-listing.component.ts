import {Component, computed, inject, OnInit, signal} from '@angular/core';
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
  SortState,
  } from '../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {injectListingPane, injectListingState} from '../../../shared/components/listing-pane/listing-pane';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {BILLBOARDS_URL} from '../billboards-shared';
import {BillboardsService} from '../billboards.service';
import {Billboard, BillboardListOptions} from '../billboards.types';
import {BillboardsTranslationPipe} from '../i18n/billboards.translation';
import {BillboardRow, billboardRow} from './billboard-rows';
import {BILLBOARDS_LISTING_STATE} from './billboards-listing.state';

const DETAILS_URL = `${BILLBOARDS_URL}/details`;
const CREATE_URL = `${BILLBOARDS_URL}/billboard-wizard`;
/** The tab a billboard opens on */
const DETAILS_TAB = 'details-billboards';
const NO_SORT: SortState = {prop: '', dir: ''};

/** What the listing comes back to from a billboard: the page, its size and the sort */
interface ListingState {
  page: number;
  pageSize: number;
  sort: SortState;
}

/**
 * The billboards, page by page, by their title, in the order the backend answers until "Title" is sorted. "Add new"
 * opens the create page; each row deletes its billboard after a question, and a click opens it on its Details tab.
 * Next to an open billboard it is the compact list.
 */
@Component({
  selector: 'app-billboards-listing',
  templateUrl: './billboards-listing.component.html',
  styleUrl: './billboards-listing.component.scss',
  imports: [
    RouterLink,
    DataTableComponent,
    CellDefDirective,
    CompactRowDefDirective,
    ButtonComponent,
    IconComponent,
    BillboardsTranslationPipe,
  ],
  providers: [BillboardsTranslationPipe],
})
export class BillboardsListingComponent implements OnInit {
  /** Set when this is the compact list next to an open billboard, not the page itself */
  protected readonly pane = injectListingPane();
  private readonly listingState = injectListingState<ListingState>(BILLBOARDS_LISTING_STATE);
  private readonly service = inject(BillboardsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly router = inject(Router);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  protected readonly detailsUrl = DETAILS_URL;
  protected readonly detailsTab = DETAILS_TAB;
  protected readonly pageSizeOptions = [10, 20, 30, 50];
  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);
  /** No sort until "Title" is sorted; then it is sent with every read */
  protected readonly sort = signal<SortState>(NO_SORT);
  protected readonly count = signal(0);
  private readonly billboards = signal<Billboard[]>([]);
  protected readonly rows = computed<BillboardRow[]>(() => {
    const missing = this.label('missing_name_translation');
    return this.billboards().map(billboard => billboardRow(billboard, this.language, missing));
  });

  protected readonly columns: ColumnConfig[] = [
    {key: 'title', label: this.label('title'), sortable: true},
    {key: 'actions', label: this.label('actions'), width: '96px', align: 'right', ellipsis: false},
  ];
  protected readonly compactColumns: ColumnConfig[] = [{key: 'title', label: this.label('title')}];

  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  async ngOnInit(): Promise<void> {
    const restored = this.listingState.restore();
    if (restored) {
      this.page.set(restored.page);
      this.pageSize.set(restored.pageSize);
      this.sort.set(restored.sort);
    }
    if (!this.pane) {
      this.juicebox.navigationEvent({
        location: this.label('billboards'),
        subject: this.label('listing'),
        link: null,
      });
      // On for every staff member who sees the listing
      this.juicebox.setActionButtons([{
        title: this.label('add_new'),
        type: 'btn-primary',
        icon: 'add',
        callback: () => this.router.navigateByUrl(CREATE_URL),
      }]);
    }
    await this.fetch();
  }

  /** A new page size reads the first page; a page reads that page */
  protected onPage(event: PageEvent): void {
    if (event.pageSize !== this.pageSize()) {
      this.pageSize.set(event.pageSize);
      this.page.set(1);
    } else {
      this.page.set(event.pageIndex + 1);
    }
    void this.fetch();
  }

  /** Sorting "Title" reads the listing again on the page it is on; the sort stays */
  protected onSort(sort: SortState): void {
    this.sort.set(sort);
    void this.fetch();
  }

  /** A billboard opens on its Details tab */
  protected open(row: BillboardRow): void {
    void this.router.navigate([DETAILS_URL, row._id, DETAILS_TAB]);
  }

  /**
   * "Delete billboard?"; OK deletes it and, whatever the backend answers, reads the listing again on its page with the
   * sort chosen. No notice shows (a missing permission shows as every refusal for one does).
   */
  protected delete(row: BillboardRow): void {
    const data: ConfirmationDialogData = {
      completeMessage: this.label('delete_billboard_question'),
      excludeQuestionMark: true,
      destructive: true,
    };
    this.dialog
      .open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {data})
      .closed.subscribe(async confirmed => {
        if (!confirmed) return;
        await this.service.removeBillboard(row._id).catch(() => null);
        await this.fetch();
      });
  }

  /** What the listing sends with the page: the sort, once "Title" was sorted; no language */
  private options(): BillboardListOptions {
    const sort = this.sort();
    return sort.dir ? {sort: {prop: sort.prop, dir: sort.dir as 'asc' | 'desc'}} : {};
  }

  private async fetch(): Promise<void> {
    const request = ++this.request;
    this.listingState.save({page: this.page(), pageSize: this.pageSize(), sort: this.sort()});
    const result = await this.service.fetchBillboards(this.page() - 1, this.pageSize(), this.options()).catch(() => null);
    // A refusal leaves the listing as it is
    if (request !== this.request || !result || !Array.isArray(result.billboards)) return;
    const count = result.count ?? 0;
    // Fewer billboards than the page shown: the last page
    const lastPage = Math.max(Math.ceil(count / this.pageSize()), 1);
    if (!result.billboards.length && this.page() > lastPage) {
      this.page.set(lastPage);
      return this.fetch();
    }
    this.billboards.set(result.billboards);
    this.count.set(count);
  }

  private label(key: string): string {
    return String(this.i18n.transform(key));
  }
}
