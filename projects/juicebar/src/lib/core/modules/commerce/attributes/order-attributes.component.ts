import {Component, effect, inject, OnInit, signal, untracked} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ButtonComponent,
  CardComponent,
  DatepickerComponent,
  DialogService,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
} from '../../../../ui-components';
import {PromiseButtonDirective} from '../../../shared/directives/PromiseButton';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {COMMERCE_URL} from '../commerce-shared';
import {CommerceService} from '../commerce.service';
import {Order, OrderAttributeField} from '../commerce.types';
import {OrderStore} from '../details/order-store';
import {CommerceTranslationPipe} from '../i18n/commerce.translation';
import {AddAttributeDialogComponent, AddAttributeResult} from './add-attribute-dialog.component';

/** ngb's date, as the old tab sent it */
interface DateStruct {
  year: number;
  month: number;
  day: number;
}

/**
 * The Attributes tab: one field per `juicecommerce:commerce:attribute` configuration, by its type, holding the
 * order's value under the field's name. "Save" stores them; "Add attribute" adds a field and reads the tab again.
 */
@Component({
  selector: 'app-order-attributes',
  templateUrl: './order-attributes.component.html',
  styleUrl: '../commerce-form.scss',
  imports: [
    ReactiveFormsModule,
    CardComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    SelectComponent,
    OptionComponent,
    DatepickerComponent,
    ButtonComponent,
    PromiseButtonDirective,
    CommerceTranslationPipe,
  ],
  providers: [CommerceTranslationPipe],
})
export class OrderAttributesComponent implements OnInit {
  private readonly orderStore = inject(OrderStore);
  private readonly service = inject(CommerceService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(CommerceTranslationPipe);
  /** The attribute fields of the orders, read once and again after one is added */
  private readonly configured = signal<OrderAttributeField[] | null>(null);
  protected readonly fields = signal<OrderAttributeField[]>([]);
  protected readonly form = signal(new FormGroup<Record<string, FormControl<unknown>>>({}));
  protected readonly savePromise = signal<Promise<void> | null>(null);
  /** The earliest date the date fields offer, as the old tab's */
  protected readonly minDate = new Date(1960, 0, 1);

  constructor() {
    // The form holds the order's values once both the order and the fields are read, and again when either is read again
    effect(() => {
      const order = this.orderStore.order();
      const fields = this.configured();
      if (order && fields) untracked(() => this.buildForm(order, fields));
    });
  }

  async ngOnInit(): Promise<void> {
    this.juicebox.setActionButtons([{
      title: this.i18n.transform('add_attribute'),
      icon: 'add',
      type: 'btn-primary',
      callback: () => this.openDialog(),
    }]);
    this.juicebox.navigationEvent({
      location: this.i18n.transform('commerces'),
      subject: this.i18n.transform('attributes'),
      link: COMMERCE_URL,
    });
    await this.loadFields();
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  /** Read again when the dialog closes by Add, Cancel or the ×, as the old tab did; not after a click outside */
  private openDialog(): void {
    this.dialog
      .open<AddAttributeDialogComponent, undefined, AddAttributeResult>(AddAttributeDialogComponent)
      .closed.subscribe(result => {
        if (result === 'outside') return;
        // As the old tab, which read the order and the fields again
        void this.orderStore.reload();
        void this.loadFields();
      });
  }

  private async store(): Promise<void> {
    const order = this.orderStore.order();
    if (!order) return;
    const data: Record<string, unknown> = {...this.form().getRawValue()};
    // A date goes out as day, month and year, except where a field's property is its own name, as in the old tab
    for (const field of this.fields()) {
      if (field.datatype !== 'date' || field.property !== field.name) continue;
      const value = data[field.name] as DateStruct | null | undefined;
      if (value && typeof value === 'object') data[field.name] = new Date(value.year, value.month - 1, value.day);
    }
    const result = await this.service.updateAttributes(order._id, data);
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error'), result?.error);
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('updated_attribute'));
  }

  private async loadFields(): Promise<void> {
    const configured = await this.configuration.getBySchema('juicecommerce:commerce:attribute');
    if (configured?.success) this.configured.set(configured.payload ?? []);
  }

  private buildForm(order: Order, fields: OrderAttributeField[]): void {
    const attributes = order.attributes ?? {};
    const form = new FormGroup<Record<string, FormControl<unknown>>>({});
    for (const field of fields) {
      form.addControl(field.name, new FormControl<unknown>(attributes[field.name], field.required ? Validators.required : []));
    }
    this.fields.set(fields);
    this.form.set(form);
  }
}
