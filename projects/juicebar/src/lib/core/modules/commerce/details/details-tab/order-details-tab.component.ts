import {Component, computed, effect, inject, linkedSignal, OnInit, signal} from '@angular/core';
import {
  ButtonComponent,
  CardComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  SlideToggleComponent,
} from '../../../../../ui-components';
import {HasPermissionHideDirective} from '../../../../shared/directives/HasPermissionHideDirective';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {COMMERCE_URL, paymentMethodOf, PDF, stateName} from '../../commerce-shared';
import {CommerceService} from '../../commerce.service';
import {Order} from '../../commerce.types';
import {CommerceTranslationPipe} from '../../i18n/commerce.translation';
import {OrderStore} from '../order-store';

/**
 * The Details tab: the order's numbers and fiscal codes, its state and the states it can move to, its payment, the
 * paid switch of an invoice payment, the seller, and "Print invoice". "Save" moves the order to the state chosen.
 */
@Component({
  selector: 'app-order-details-tab',
  templateUrl: './order-details-tab.component.html',
  styleUrl: '../../commerce-form.scss',
  imports: [
    CardComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    SelectComponent,
    OptionComponent,
    SlideToggleComponent,
    ButtonComponent,
    PromiseButtonDirective,
    HasPermissionHideDirective,
    CommerceTranslationPipe,
  ],
  providers: [CommerceTranslationPipe],
})
export class OrderDetailsTabComponent implements OnInit {
  private readonly store = inject(OrderStore);
  private readonly service = inject(CommerceService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(CommerceTranslationPipe);
  /** Counts the readings of the next states, so a slower older answer can't replace a newer one */
  private statesRequest = 0;

  /** The order the page read, read again after each change here */
  protected readonly order = this.store.order;
  /** The states the order can move to, by their name in the admin's language */
  protected readonly states = signal<Array<{value: string; name: string}>>([]);
  /** The state chosen in "Change state"; empty once cleared, as the old tab sent it */
  protected readonly chosenState = signal<string | undefined>(undefined);
  protected readonly savePromise = signal<Promise<void> | null>(null);
  protected readonly printPromise = signal<Promise<void> | null>(null);

  protected readonly state = computed(() => this.order()?.workflow?.state ?? '');
  protected readonly stateText = computed(() => stateName(this.i18n, this.state()));
  protected readonly paymentMethod = computed(() => {
    const order = this.order();
    return order ? paymentMethodOf(order) : null;
  });
  protected readonly attributes = computed(() => this.order()?.attributes ?? {});
  /** The paid switch: the order's value, the switched one while it is stored, and the order's again if that fails */
  protected readonly paid = linkedSignal(() => !!this.attributes()['invoicePaymentPayed']);
  /** The last JIR and the last ZKI of the order's fiscal receipts */
  protected readonly fiscal = computed(() => {
    const receipts = (this.attributes()['fiscalization'] as Array<{jir?: string; zki?: string}> | undefined) ?? [];
    let jir = '';
    let zki = '';
    for (const receipt of receipts) {
      if (receipt.jir) jir = receipt.jir;
      if (receipt.zki) zki = receipt.zki;
    }
    return {jir, zki};
  });

  constructor() {
    // The states the order can move to, read for the order as it is read, and read again
    effect(() => {
      const order = this.order();
      if (order) void this.loadStates(order);
    });
  }

  ngOnInit(): void {
    this.juicebox.navigationEvent({
      location: this.i18n.transform('commerces'),
      subject: this.i18n.transform('details'),
      link: COMMERCE_URL,
    });
  }

  protected chooseState(state: string | null): void {
    this.chosenState.set(state ?? '');
  }

  /** Moves the order to the state chosen; Save is not held back without one, as in the old tab */
  protected save(): void {
    this.savePromise.set(this.changeState());
  }

  /** Stores the paid switch at once; a refusal puts the switch back */
  protected async setPaid(paid: boolean): Promise<void> {
    const order = this.order();
    if (!order) return;
    this.paid.set(paid);
    const result = await this.service.updateAttributes(order._id, {invoicePaymentPayed: paid});
    if (!result?.success) {
      this.paid.set(!paid);
      this.juicebox.showToast('error', this.i18n.transform('error_saving_changes'));
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('updated'));
    await this.store.reload();
  }

  protected print(): void {
    const order = this.order();
    if (order) {
      this.printPromise.set(this.service.printInvoice(order._id)
        .then(pdf => this.juicebox.downloadBlob(new Blob([pdf], {type: PDF}), 'invoice.pdf')));
    }
  }

  private async changeState(): Promise<void> {
    const order = this.order();
    if (!order) return;
    const result = await this.service.changeState(order._id, {
      workflow: order.workflow?.workflow,
      process: this.chosenState(),
      options: '',
    });
    if (!result?.success || !result.payload?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error_changing_state'));
      return;
    }
    this.chosenState.set(undefined);
    this.juicebox.showToast('success', this.i18n.transform('updated_state'));
    await this.store.reload();
  }

  private async loadStates(order: Order): Promise<void> {
    const request = ++this.statesRequest;
    const states = await this.service.getAvailableStates(order._id, {workflow: order.workflow?.workflow});
    if (request !== this.statesRequest || !states?.success) return;
    this.states.set((states.payload ?? []).map(value => ({value, name: stateName(this.i18n, value)})));
  }
}
