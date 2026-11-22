import {DatePipe} from '@angular/common';
import {Component, computed, inject, OnInit} from '@angular/core';
import {CellDefDirective, ColumnConfig, DataTableComponent, IconComponent} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {COMMERCE_URL} from '../../commerce-shared';
import {CommerceTranslationPipe} from '../../i18n/commerce.translation';
import {OrderStore} from '../order-store';

/**
 * The State logs tab: the order's moves to a state, oldest first, all on one page, each with its result, time, state
 * and error; a failed move's row is marked. An order without moves shows an empty list.
 */
@Component({
  selector: 'app-state-logs-tab',
  templateUrl: './state-logs-tab.component.html',
  styleUrl: './state-logs-tab.component.scss',
  imports: [DatePipe, DataTableComponent, CellDefDirective, IconComponent, CommerceTranslationPipe],
  providers: [CommerceTranslationPipe],
})
export class StateLogsTabComponent implements OnInit {
  private readonly store = inject(OrderStore);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(CommerceTranslationPipe);

  /** The order's moves, oldest first, each marked when it failed or has no result */
  protected readonly rows = computed(() => (this.store.order()?.workflow?.history ?? [])
    .map((entry, index) => ({...entry, _id: index, failed: !entry.result?.success})));
  protected readonly pageSize = computed(() => Math.max(this.rows().length, 1));
  protected readonly columns: ColumnConfig[] = [
    {key: 'result', label: String(this.i18n.transform('result')), width: '88px', sortable: false},
    {key: 'timestamp', label: String(this.i18n.transform('timestamp')), sortable: false},
    {key: 'state', label: String(this.i18n.transform('state')), sortable: false, listRole: 'name'},
    {key: 'error', label: String(this.i18n.transform('error')), sortable: false},
  ];

  ngOnInit(): void {
    this.juicebox.navigationEvent({
      location: this.i18n.transform('commerces'),
      subject: this.i18n.transform('state-logs'),
      link: COMMERCE_URL,
    });
  }
}
