import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DIALOG_DATA,
  DialogActionsComponent,
  DialogContentComponent,
  DialogRef,
  DialogTitleComponent,
  IconComponent,
  InputDirective,
  PageEvent,
  ProgressSpinnerComponent,
} from '../../../../ui-components';
import {JuiceboxService} from '../../services/Juicebox.service';
import {AssetContentItem, assetContentItems, assetTitle} from './asset-content';
import {AssetKind, AssetSearchDialogData, LedgerAsset} from './asset-selector.types';
import {AssetsService} from './assets.service';
import {AssetSelectorTranslationPipe} from './i18n/asset-selector.translation';

const PAGE_SIZE = 10;
/** The pause after the last key before the list is read */
const TYPING_DELAY_MS = 500;
/** The publishers the organisation's own is looked for among */
const PUBLISHERS_LIMIT = 200;

/** A listed asset with what its row shows */
interface AssetRow {
  id: string;
  asset: LedgerAsset;
  title: string;
  tags: string[];
  content: AssetContentItem[];
  quantity: number;
  amount: number;
  /** The quantity's share of the amount, in per cent */
  availability: number;
  pool: number;
  /** The pool balance's share of the quantity, in per cent */
  poolShare: number;
  selected: boolean;
}

/**
 * The old asset search dialog: the assets of one kind (tickets, packages, vouchers, coupons) of the ledger publisher of
 * the staff member's organisation, whose title contains the text typed, newest first, page by page. A click selects
 * an asset; "Choose" hands it back and closes the dialog.
 */
@Component({
  selector: 'app-asset-search-dialog',
  templateUrl: './asset-search-dialog.component.html',
  styleUrl: './asset-search-dialog.component.scss',
  imports: [
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    ButtonComponent,
    DataTableComponent,
    CellDefDirective,
    IconComponent,
    InputDirective,
    ProgressSpinnerComponent,
    AssetSelectorTranslationPipe,
  ],
  providers: [AssetSelectorTranslationPipe],
})
export class AssetSearchDialogComponent implements OnInit {
  private readonly data = inject<AssetSearchDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<LedgerAsset>>(DialogRef);
  private readonly service = inject(AssetsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(AssetSelectorTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  protected readonly kinds: AssetKind[] = this.data?.types ?? [];
  /** The chosen kind's name */
  protected readonly kind = signal(this.data?.type ?? '');
  protected readonly token = signal('');
  protected readonly page = signal(1);
  protected readonly pageSize = PAGE_SIZE;
  protected readonly pageSizeOptions = [PAGE_SIZE];
  protected readonly count = signal(0);
  protected readonly loading = signal(false);
  private readonly assets = signal<LedgerAsset[]>([]);
  protected readonly selected = signal<LedgerAsset | null>(null);
  /** The pages show only once read and with more assets than one page holds, as in the old dialog */
  protected readonly pagesShown = computed(() => !this.loading() && this.count() > this.pageSize);

  protected readonly columns: ColumnConfig[] = [
    {key: 'title', label: this.label('title'), ellipsis: false},
    {key: 'tags', label: this.label('tags'), ellipsis: false},
    {key: 'content', label: this.label('content'), ellipsis: false},
    {key: 'availability', label: this.label('availability'), width: '130px', ellipsis: false},
    {key: 'pool', label: this.label('pool'), width: '130px', ellipsis: false},
    {key: 'actions', label: this.label('actions'), width: '90px'},
  ];

  protected readonly rows = computed<AssetRow[]>(() => {
    const selectedId = this.selected()?.id;
    return this.assets().map(asset => {
      const quantity = asset.quantity ?? 0;
      const amount = asset.amount ?? 0;
      const pool = typeof asset.poolBalance === 'number' ? asset.poolBalance : 0;
      return {
        id: asset.id,
        asset,
        title: assetTitle(asset, this.language),
        tags: asset.tags ?? [],
        content: assetContentItems(asset, this.language),
        quantity,
        amount,
        availability: share(quantity, amount),
        pool,
        poolShare: share(pool, quantity),
        selected: asset.id === selectedId,
      };
    });
  });

  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;
  private timer?: ReturnType<typeof setTimeout>;
  /** The address of the organisation's publisher, looked up once it is found */
  private publisherAddress: string | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  ngOnInit(): void {
    this.read(0);
  }

  /** Half a second after the last key, from the first page */
  protected onSearch(token: string): void {
    this.token.set(token);
    this.page.set(1);
    this.read(TYPING_DELAY_MS);
  }

  protected chooseKind(kind: AssetKind): void {
    if (kind.disabled) return;
    this.kind.set(kind.name);
    this.page.set(1);
    this.read(0);
  }

  protected onPage(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
    this.read(0);
  }

  protected select(row: AssetRow): void {
    this.selected.set(row.asset);
  }

  protected choose(): void {
    const asset = this.selected();
    if (asset) this.dialogRef.close(asset);
  }

  protected cancel(): void {
    this.dialogRef.close();
  }

  /** The list is emptied and the spinner shows at once; it is read after `delay` */
  private read(delay: number): void {
    clearTimeout(this.timer);
    const request = ++this.request;
    this.assets.set([]);
    this.loading.set(true);
    this.timer = setTimeout(() => void this.load(request), delay);
  }

  private async load(request: number): Promise<void> {
    const kind = this.kinds.find(candidate => candidate.name === this.kind());
    const address = kind ? await this.findPublisher().catch(() => null) : null;
    if (request !== this.request) return;
    if (!kind || !address) {
      this.count.set(0);
      this.loading.set(false);
      return;
    }
    const result = await this.service.fetchAll(this.page() - 1, PAGE_SIZE, address, {
      filters: {type: kind.filter || '', title: this.token(), language: this.language},
    }).catch(() => null);
    if (request !== this.request) return;
    this.assets.set(result?.payload?.assets ?? []);
    this.count.set(result?.payload?.count ?? 0);
    this.loading.set(false);
  }

  /** The ledger publisher of the staff member's organisation, among the first 200; none where it has none */
  private async findPublisher(): Promise<string | null> {
    if (this.publisherAddress) return this.publisherAddress;
    const [result, organisation] = await Promise.all([
      this.service.fetchPublishers(0, PUBLISHERS_LIMIT, {}),
      this.juicebox.getLoggedInOrganisation(),
    ]);
    const publisher = (result?.payload?.publishers ?? []).find(candidate => candidate.organisation_id == organisation?._id);
    return this.publisherAddress = publisher?.address ?? null;
  }

  private label(key: string): string {
    return String(this.i18n.transform(key));
  }
}

/** A value's share of a whole, in per cent; nothing of nothing */
function share(value: number, whole: number): number {
  if (!whole) return 0;
  return Math.max(0, Math.min(100, (value / whole) * 100));
}
