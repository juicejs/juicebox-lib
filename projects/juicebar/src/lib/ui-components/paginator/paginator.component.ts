import { Component, ChangeDetectionStrategy, booleanAttribute, input, output, model, computed, inject } from '@angular/core';
import { DATA_TABLE_LABELS } from '../data-table/data-table.labels';

export interface PageEvent {
  pageIndex: number;
  pageSize: number;
  length: number;
}

@Component({
  selector: 'app-paginator',
  templateUrl: './paginator.component.html',
  styleUrls: ['./paginator.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginatorComponent {
  length = input<number>(0);
  pageSize = input<number>(10);
  pageSizeOptions = input<number[]>([5, 10, 25, 50]);
  pageIndex = model<number>(0);
  private readonly labels = inject(DATA_TABLE_LABELS);
  /** Labels: as provided for every table (DATA_TABLE_LABELS), unless passed here */
  rowsPerPageLabel = input(this.labels.rowsPerPage);
  previousLabel = input(this.labels.previousPage);
  nextLabel = input(this.labels.nextPage);
  /** Between the range and the total: "1–10 of 185" */
  ofLabel = input(this.labels.of);
  /** For a narrow list: only the range and the previous and next buttons */
  compact = input(false, { transform: booleanAttribute });

  page = output<PageEvent>();

  get totalPages(): number {
    return Math.ceil(this.length() / this.pageSize());
  }

  /** No items: the range reads "0 of 0" and there are no page numbers */
  protected readonly empty = computed(() => this.length() === 0);
  /** First and last item of the current page, for the "x–y of z" range */
  protected readonly rangeStart = computed(() => this.pageIndex() * this.pageSize() + 1);
  protected readonly rangeEnd = computed(() => Math.min((this.pageIndex() + 1) * this.pageSize(), this.length()));
  protected readonly isLastPage = computed(() => this.pageIndex() >= this.totalPages - 1);

  protected readonly pages = computed<(number | '…')[]>(() => {
    const total = Math.ceil(this.length() / this.pageSize());
    if (total === 0) return [];
    const current = this.pageIndex() + 1;
    const result: (number | '…')[] = [];
    const win = 2;

    result.push(1);
    if (current - win > 2) result.push('…');
    for (let p = Math.max(2, current - win); p <= Math.min(total - 1, current + win); p++) {
      result.push(p);
    }
    if (current + win < total - 1) result.push('…');
    if (total > 1) result.push(total);

    return result;
  });

  goToPage(p: number | '…') {
    if (p === '…') return;
    const idx = (p as number) - 1;
    if (idx === this.pageIndex()) return;
    this.pageIndex.set(idx);
    this.emitPageEvent();
  }

  previousPage() {
    if (this.pageIndex() > 0) {
      this.pageIndex.update(i => i - 1);
      this.emitPageEvent();
    }
  }

  nextPage() {
    if (this.pageIndex() < this.totalPages - 1) {
      this.pageIndex.update(i => i + 1);
      this.emitPageEvent();
    }
  }

  /** A new page size starts again at the first page */
  setPageSize(size: number) {
    if (size === this.pageSize()) return;
    this.pageIndex.set(0);
    this.page.emit({ pageIndex: 0, pageSize: size, length: this.length() });
  }

  private emitPageEvent() {
    this.page.emit({
      pageIndex: this.pageIndex(),
      pageSize: this.pageSize(),
      length: this.length()
    });
  }
}
