import {Component, computed, inject, OnInit, output, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {
  ButtonComponent,
  DIALOG_DATA,
  DialogActionsComponent,
  DialogContentComponent,
  DialogRef,
  DialogTitleComponent,
  FormFieldComponent,
  LabelComponent,
  OptionComponent,
  SelectComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {listedName} from '../../../articles/listing/article-rows';
import {OffersService} from '../../../offers/offers.service';
import {Offer} from '../../../offers/offers.types';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';

/** What the Offers tab gives the dialog */
export interface AddOfferDialogData {
  billboardId: string;
}

/** How many offers a search reads */
const PAGE_SIZE = 10;

/**
 * "Add Offer": the first 10 offers whose name holds the text typed, read again with each key, without those the
 * billboard holds or that are chosen; choosing one takes it out of the offered ones at once. "Add" adds the chosen ones
 * (none too), hands the billboard's offers followed by them back to the tab (`added`) and closes. "Cancel" and the ×
 * close it without adding.
 */
@Component({
  selector: 'app-billboard-add-offer-dialog',
  templateUrl: './add-offer-dialog.component.html',
  styleUrl: './add-offer-dialog.component.scss',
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
    BillboardsTranslationPipe,
  ],
  providers: [BillboardsTranslationPipe],
})
export class AddOfferDialogComponent implements OnInit {
  private readonly billboards = inject(BillboardsService);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialogRef = inject(DialogRef);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly data = inject<AddOfferDialogData>(DIALOG_DATA);
  private readonly language = this.juicebox.getLanguage();

  /** The billboard's offers as the dialog read them, followed by the chosen ones */
  readonly added = output<string[]>();

  protected readonly chosen = new FormControl<string[]>([], {nonNullable: true});
  /** The offers offered: found by the last search, neither held by the billboard nor chosen */
  private readonly offered = signal<Offer[]>([]);
  /** The billboard's `offers` as last read */
  private readonly billboardOffers = signal<string[]>([]);

  /**
   * An offer offered shows by its name after its language's code; once chosen, by its name alone, in the admin's
   * language, else in its first language
   */
  protected readonly options = computed(() => {
    const missing = String(this.i18n.transform('missing_name_translation'));
    return this.offered().map(offer => {
      const name = listedName(offer.name, this.language);
      const text = !name ? '' : name.missing ? missing : name.text;
      return {id: offer._id, label: name?.code && !name.missing ? `[${name.code}] ${text}` : text, chosenLabel: text};
    });
  });
  protected readonly addPromise = signal<Promise<void> | null>(null);

  /** Count the readings, so a slower older answer can't replace a newer one */
  private searchRequest = 0;
  private billboardRequest = 0;

  constructor() {
    // Choosing an offer takes it out of the offered ones at once; one unchosen comes back with the next search
    this.chosen.valueChanges.pipe(takeUntilDestroyed()).subscribe(ids => {
      const chosen = new Set(ids);
      this.offered.update(offers => offers.filter(offer => !chosen.has(offer._id)));
    });
  }

  /** As the old dialog: the offers and the billboard, and the billboard once more */
  ngOnInit(): void {
    this.search('');
    void this.readBillboard();
  }

  /** Each key typed: the offers found for the field's text and the billboard again; the choice stays */
  protected search(term: string): void {
    void this.findOffers(term);
  }

  /** `addtoBillboard` with `offers` holding the chosen ids, even none; no notice, the answer is not looked at */
  add(): void {
    this.addPromise.set(this.addChosen());
  }

  protected close(): void {
    this.dialogRef.close();
  }

  private async addChosen(): Promise<void> {
    const ids = [...this.chosen.value];
    const offers = [...this.billboardOffers(), ...ids];
    await this.billboards.addtoBillboard(this.data.billboardId, {offers: ids}).catch(() => null);
    this.added.emit(offers);
    this.dialogRef.close(true);
  }

  /**
   * `juicecommerce:offers#searchOffers` for the first page of 10, and the billboard; once both have answered, the offers
   * found that the billboard does not hold and that are not chosen are offered, each once
   */
  private async findOffers(term: string): Promise<void> {
    const request = ++this.searchRequest;
    const params = {property: 'name', fullText: true, language: this.language, term};
    const [answer, held] = await Promise.all([
      this.offers.searchOffers(0, PAGE_SIZE, params, {}).catch(() => null),
      this.readBillboard(),
    ]);
    if (request !== this.searchRequest) return;
    const items: Offer[] = Array.isArray(answer?.items) ? answer.items : [];
    const excluded = new Set([...(held ?? this.billboardOffers()), ...this.chosen.value]);
    const offered: Offer[] = [];
    for (const offer of items) {
      if (!offer?._id || excluded.has(offer._id)) continue;
      excluded.add(offer._id);
      offered.push(offer);
    }
    this.offered.set(offered);
  }

  /** The billboard's `offers`, null where it cannot be read; the dialog keeps those it read last */
  private async readBillboard(): Promise<string[] | null> {
    const request = ++this.billboardRequest;
    const result = await this.billboards.get(this.data.billboardId).catch(() => null);
    const offers = result?.success && result.payload ? (result.payload.offers ?? []).map(String) : null;
    if (offers && request === this.billboardRequest) this.billboardOffers.set(offers);
    return offers;
  }
}
