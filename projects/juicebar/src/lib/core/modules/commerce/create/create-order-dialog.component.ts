import {DialogRef} from '@angular/cdk/dialog';
import {Component, inject, OnInit, signal} from '@angular/core';
import {FormControl, ReactiveFormsModule, Validators} from '@angular/forms';
import {
  ButtonComponent,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  FormFieldComponent,
  LabelComponent,
  OptionComponent,
  SelectComponent,
} from '../../../../ui-components';
import {PromiseButtonDirective} from '../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {EntitiesService} from '../../entities/entities.service';
import {Entity, EntitySearchTerm} from '../../entities/entities.types';
import {CommerceService} from '../commerce.service';
import {CommerceTranslationPipe} from '../i18n/commerce.translation';

const PAGE_SIZE = 10;

/**
 * "Create new": an order for one of the organisation's private customers, in the workflow `workflow:commerce`. The
 * customers come 10 at a time sorted by last name, more as the list is scrolled; typing searches the first word in
 * the first names and a second word in the last names. Closes with the new order's id.
 */
@Component({
  selector: 'app-create-order-dialog',
  templateUrl: './create-order-dialog.component.html',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    PromiseButtonDirective,
    CommerceTranslationPipe,
  ],
  providers: [CommerceTranslationPipe],
})
export class CreateOrderDialogComponent implements OnInit {
  private readonly entities = inject(EntitiesService);
  private readonly service = inject(CommerceService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialogRef = inject<DialogRef<string>>(DialogRef);
  private readonly i18n = inject(CommerceTranslationPipe);

  protected readonly customer = new FormControl<string | null>(null, Validators.required);
  protected readonly customers = signal<Array<{_id: string; name: string}>>([]);
  private count = 0;
  /** How many customers of the current search the backend sent so far; the chosen one kept on top is not counted */
  private fetched = 0;
  private filter: EntitySearchTerm[] = [];
  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;
  protected readonly savePromise = signal<Promise<void> | null>(null);

  async ngOnInit(): Promise<void> {
    await this.load(0, true);
  }

  /** The first word is searched in the first names, a second one in the last names; empty, the list starts again */
  protected search(term: string): void {
    const words = term.split(/(\s+)/);
    const byName = (property: string, word: string): EntitySearchTerm => ({fullText: true, language: false, property, term: word});
    this.filter = term ? [byName('firstname', words[0]), ...(words[2] ? [byName('lastname', words[2])] : [])] : [];
    void this.load(0, true);
  }

  protected loadMore(): void {
    if (this.fetched < this.count) void this.load(this.fetched / PAGE_SIZE, false);
  }

  protected save(): void {
    this.savePromise.set(this.create());
  }

  private async create(): Promise<void> {
    const customerId = this.customer.value;
    if (!customerId) return;
    const result = await this.service.createCommerce(customerId, 'workflow:commerce');
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error'), result?.error);
      return;
    }
    this.dialogRef.close(result.payload);
  }

  protected close(): void {
    this.dialogRef.close();
  }

  private async load(page: number, fresh: boolean): Promise<void> {
    const request = ++this.request;
    const result = await this.entities.fetch(page, PAGE_SIZE, {
      type: 'private',
      sort: {dir: 'asc', prop: 'lastname'},
      filter: this.filter,
    });
    if (request !== this.request || !result?.success) return;
    const found = (result.payload?.items ?? []).map((entity: Entity) => ({_id: entity._id, name: `${entity.firstname ?? ''} ${entity.lastname ?? ''}`}));
    this.count = result.payload?.count ?? 0;
    this.fetched = (fresh ? 0 : this.fetched) + found.length;
    // The chosen customer stays an option while another search is shown
    const chosen = this.customers().find(customer => customer._id === this.customer.value);
    const kept = fresh ? (chosen && !found.some(customer => customer._id === chosen._id) ? [chosen] : []) : this.customers();
    this.customers.set([...kept, ...found]);
  }
}
