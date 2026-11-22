import {Component, computed, effect, inject, OnDestroy, OnInit, signal} from '@angular/core';
import {
  ButtonComponent,
  CellDefDirective,
  ColumnConfig,
  DataTableComponent,
  DialogService,
  IconComponent,
  TooltipDirective,
} from '../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {HasPermissionHideDirective} from '../../../shared/directives/HasPermissionHideDirective';
import {PromiseButtonDirective} from '../../../shared/directives/PromiseButton';
import {AutoLanguagePipe} from '../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {COMMERCE_URL, inLanguage, PDF} from '../commerce-shared';
import {CommerceService} from '../commerce.service';
import {Order, OrderItem, Person} from '../commerce.types';
import {OrderStore} from '../details/order-store';
import {CommerceTranslationPipe} from '../i18n/commerce.translation';
import {AddItemDialogComponent, AddItemDialogData} from './add-item/add-item-dialog.component';

/** An item with what its row shows */
interface ItemRow extends OrderItem {
  name: string;
  description: string;
  price: number | undefined;
  discountText: string;
  printable: boolean;
}

/**
 * The Items tab: the order's items on one page, with "Print" for the tickets of an item with issued assets and delete
 * for staff with `commerces:role#delete`. "Add item" is the tab's action while the order is not locked.
 */
@Component({
  selector: 'app-order-items',
  templateUrl: './order-items.component.html',
  imports: [
    DataTableComponent,
    CellDefDirective,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    PromiseButtonDirective,
    HasPermissionHideDirective,
    CommerceTranslationPipe,
  ],
  providers: [CommerceTranslationPipe],
})
export class OrderItemsComponent implements OnInit, OnDestroy {
  private readonly store = inject(OrderStore);
  private readonly service = inject(CommerceService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(CommerceTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  /** The old tab named items as AutoLanguagePipe does: another language's text, marked, where the admin's is empty */
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  /** The tab was left: an answer that comes later sets no page action */
  private destroyed = false;

  /** The order the page read, read again after an item is added or removed */
  private readonly order = this.store.order;
  /** The print running for each item */
  protected readonly printing = signal<Record<string, Promise<unknown>>>({});
  protected readonly rows = computed<ItemRow[]>(() => (this.order()?.items ?? []).map(item => ({
    ...item,
    name: this.autoLanguage.transform(item._article?.name ?? ''),
    description: inLanguage(item._article?.shortDescription, this.language),
    price: item.grossValueWithoutDiscount || item.grossValue,
    discountText: item.discount ? (item.discount.value ?? 0).toFixed(2) : '0',
    printable: !!item.attributes?.assets,
  })));
  protected readonly pageSize = computed(() => Math.max(this.rows().length, 1));
  protected readonly columns: ColumnConfig[] = [
    {key: 'name', label: String(this.i18n.transform('name')), sortable: false},
    {key: 'description', label: String(this.i18n.transform('description')), sortable: false},
    {key: 'price', label: String(this.i18n.transform('price')), sortable: false, align: 'right'},
    {key: 'discount', label: String(this.i18n.transform('discount')), sortable: false, align: 'right'},
    {key: 'quantity', label: String(this.i18n.transform('quantity')), sortable: false, align: 'right'},
    {key: 'delivery', label: String(this.i18n.transform('delivery')), sortable: false},
    {key: 'total', label: String(this.i18n.transform('total_price')), sortable: false, align: 'right'},
    {key: 'actions', label: String(this.i18n.transform('actions')), sortable: false, width: '112px', align: 'right', ellipsis: false},
  ];

  constructor() {
    // "Add item" while the order is not locked, set again whenever the order is read again
    effect(() => {
      const order = this.order();
      if (order && !this.destroyed) this.setActions(order);
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
  }

  ngOnInit(): void {
    this.juicebox.navigationEvent({
      location: this.i18n.transform('commerces'),
      subject: this.i18n.transform('items'),
      link: COMMERCE_URL,
    });
  }

  /** One ticket per unit of the quantity, each as `ticket.pdf` */
  protected print(row: ItemRow): void {
    const order = this.order();
    const item = order?.items.find(candidate => candidate._id === row._id);
    if (!order || !item?.attributes?.assets?.length) return;
    const prints: Promise<unknown>[] = [];
    for (let unit = 0; unit < item.quantity; unit++) {
      const persons = item.attributes.personalisation;
      const person = persons ? (Array.isArray(persons) && persons.length > 0 ? persons[unit] : persons as Person) : null;
      const payload = {item: this.withNames(item), personalisation: person ?? null, commerce: this.withNamesOrder(order)};
      prints.push(this.service.generateOfflineTicket(item.attributes.assets[unit], order.customer_id, payload)
        .then(pdf => this.juicebox.downloadBlob(new Blob([pdf], {type: PDF}), 'ticket.pdf')));
    }
    this.printing.update(printing => ({...printing, [item._id]: Promise.all(prints)}));
  }

  protected remove(row: ItemRow): void {
    const order = this.order();
    if (!order) return;
    const data: ConfirmationDialogData = {
      completeMessage: this.i18n.transform('are_you_sure_you_want_to_delete_item'),
      action: this.i18n.transform('delete'),
      subject: row.name,
      confirm: 'ok',
      destructive: true,
    };
    this.dialog
      .open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {data})
      .closed.subscribe(async confirmed => {
        if (!confirmed) return;
        const result = await this.service.removeItem(order._id, row._id);
        if (!result?.success) {
          this.juicebox.showToast('error', this.i18n.transform('item_delete_failed'));
          return;
        }
        this.juicebox.showToast('success', this.i18n.transform('item_deleted'));
        await this.store.reload();
      });
  }

  private openDialog(): void {
    const order = this.order();
    if (!order) return;
    this.dialog
      .open<AddItemDialogComponent, AddItemDialogData, unknown>(AddItemDialogComponent, {
        data: {orderId: order._id},
        disableClose: true,
        width: '800px',
      })
      .closed.subscribe(() => void this.store.reload());
  }

  private setActions(order: Order): void {
    this.juicebox.setActionButtons(order.locked ? [] : [{
      title: this.i18n.transform('add_item'),
      icon: 'add',
      type: 'btn-primary',
      callback: () => this.openDialog(),
    }]);
  }

  /**
   * The item as the old tab sent it with a ticket: the article's name already in the admin's language (AutoLanguagePipe)
   * where it was kept per language.
   */
  private withNames(item: OrderItem): OrderItem {
    const name = item._article?.name;
    if (!item._article || name == null || typeof name === 'string') return item;
    return {...item, _article: {...item._article, name: this.autoLanguage.transform(name)}};
  }

  private withNamesOrder(order: Order): Order {
    return {...order, items: order.items.map(item => this.withNames(item))};
  }
}
