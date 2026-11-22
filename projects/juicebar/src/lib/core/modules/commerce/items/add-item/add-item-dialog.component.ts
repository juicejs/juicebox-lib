import {DialogRef} from '@angular/cdk/dialog';
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed, toSignal} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {firstValueFrom} from 'rxjs';
import {
  ButtonComponent,
  DIALOG_DATA,
  DialogActionsComponent,
  DialogContentComponent,
  DialogService,
  DialogTitleComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {inLanguage} from '../../commerce-shared';
import {CommerceService} from '../../commerce.service';
import {AssetChoice, LedgerAsset, Offer, Person} from '../../commerce.types';
import {CommerceTranslationPipe} from '../../i18n/commerce.translation';
import {CalendarTicketComponent} from '../asset-params/calendar-ticket.component';
import {SeatingTicketComponent} from '../asset-params/seating-ticket.component';
import {VoucherPriceComponent} from '../asset-params/voucher-price.component';
import {canAddToCart, ChosenArticle} from '../can-add-to-cart';
import {PersonalisationDialogComponent, PersonalisationDialogData} from '../personalisation/personalisation-dialog.component';

export interface AddItemDialogData {
  orderId: string;
}

/** Which picker the article's asset needs */
type AssetKind = 'voucher' | 'calendar' | 'seating' | null;

/**
 * "Add item": an article (for an order with `addOffer`, from an offer chosen first) and its quantity, with what the
 * article's asset needs (a voucher's price, a calendar ticket's day and time, seats) and, for a personalised article,
 * a person per unit. One item per seat, or one item with the quantity, is added; then the dialog closes.
 */
@Component({
  selector: 'app-add-item-dialog',
  templateUrl: './add-item-dialog.component.html',
  styleUrl: './add-item-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    PromiseButtonDirective,
    VoucherPriceComponent,
    CalendarTicketComponent,
    SeatingTicketComponent,
    CommerceTranslationPipe,
  ],
  providers: [CommerceTranslationPipe],
})
export class AddItemDialogComponent implements OnInit {
  private readonly service = inject(CommerceService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  private readonly data = inject<AddItemDialogData>(DIALOG_DATA);
  private readonly i18n = inject(CommerceTranslationPipe);
  protected readonly language = this.juicebox.getLanguage();

  protected readonly form = new FormGroup({
    offer: new FormControl<string | null>(null),
    article: new FormControl<string | null>(null, Validators.required),
    quantity: new FormControl<number | null>(1, Validators.required),
  });
  private readonly status = toSignal(this.form.statusChanges, {initialValue: this.form.status});

  /** The order's `addOffer`: an offer is chosen first */
  protected readonly chooseOffer = signal(false);
  protected readonly offers = signal<Array<{_id: string; name: string}>>([]);
  protected readonly articles = signal<ChosenArticle[]>([]);
  protected readonly article = signal<ChosenArticle | null>(null);
  /** The article's stock; none where its stock has no quantity, as in the old dialog */
  protected readonly maxQuantity = signal<number | undefined>(10000);
  protected readonly asset = signal<LedgerAsset | null>(null);
  protected readonly quantity = toSignal(this.form.controls.quantity.valueChanges, {initialValue: 1});
  /** What the asset picker chose last */
  private readonly choice = signal<AssetChoice | null>(null);
  protected readonly addPromise = signal<Promise<void> | null>(null);

  /** The articles as the options show them: name and short description in the admin's language */
  protected readonly articleOptions = computed(() => this.articles().map(article => ({
    _id: article._id,
    name: inLanguage(article.name, this.language),
    description: inLanguage(article.shortDescription, this.language),
  })));
  protected readonly assetKind = computed<AssetKind>(() => {
    const asset = this.asset();
    if (!asset) return null;
    if (asset.type !== 'ticket') return asset.type === 'voucher' ? 'voucher' : null;
    const strategy = asset.strategy?.key;
    if (strategy === 'tickets:calendar' || strategy === 'group:tickets:calendar') return 'calendar';
    return strategy === 'tickets:seating' ? 'seating' : null;
  });
  protected readonly canAdd = computed(() => this.status() === 'VALID' && canAddToCart(this.article(), this.choice()));

  /** What the article's stock strategy gets with the item, from the picker */
  private volume: Record<string, unknown> = {};
  private offerId: string | null = null;
  /** Counts the readings, so a slower older answer can't replace a newer one */
  private articleRequest = 0;
  private assetRequest = 0;

  constructor() {
    this.form.controls.quantity.valueChanges.pipe(takeUntilDestroyed()).subscribe(quantity => {
      this.article.update(article => article ? {...article, selectedAmount: quantity ?? 0} : article);
    });
  }

  async ngOnInit(): Promise<void> {
    await this.searchArticles('');
    const result = await this.service.get(this.data.orderId);
    if (!result?.success || !result.payload) return;
    if (result.payload.attributes?.['addOffer']) {
      this.chooseOffer.set(true);
      this.form.controls.offer.setValidators(Validators.required);
      this.form.controls.offer.updateValueAndValidity();
      await this.searchOffers('');
    }
  }

  /** The 10 newest articles that are no package and not archived whose name contains the text; an offer's articles once one is chosen */
  protected async searchArticles(term: string): Promise<void> {
    const request = ++this.articleRequest;
    if (this.chooseOffer() && this.offerId) {
      await this.loadOfferArticles(this.offerId, request);
      return;
    }
    const result = await this.service.fetchArticles(0, 10, {
      sort: {prop: 'created', dir: 'desc'},
      filter: [{property: 'name', fullText: true, language: this.language, term}],
      filters: {archived: false, type: {$ne: 'package'}},
    });
    if (request !== this.articleRequest || !result?.success) return;
    this.articles.set(result.payload?.items ?? []);
  }

  protected async searchOffers(term: string): Promise<void> {
    const result = await this.service.searchOffers(0, 10, {property: 'name', fullText: true, language: this.language, term}, {archived: false});
    this.offers.set((result?.items ?? []).map((offer: Offer) => ({_id: offer._id, name: inLanguage(offer.name, this.language)})));
  }

  /** An offer's articles, each named by its title; the article chosen is cleared */
  protected async selectOffer(offerId: string | null): Promise<void> {
    this.offerId = offerId;
    if (!offerId) return;
    this.form.controls.article.setValue(null);
    this.article.set(null);
    this.asset.set(null);
    await this.loadOfferArticles(offerId, ++this.articleRequest);
  }

  protected async selectArticle(articleId: string | null): Promise<void> {
    this.volume = {};
    this.choice.set(null);
    const found = this.articles().find(article => article._id === articleId);
    if (!found) {
      this.article.set(null);
      this.asset.set(null);
      return;
    }
    const article: ChosenArticle = {...found, selectedAmount: this.form.controls.quantity.value ?? 0};
    const stock = article.stocks?.[0]?.quantity;
    this.maxQuantity.set(stock);
    this.article.set(article);
    if (stock === 0) this.juicebox.showToast('warning', this.i18n.transform('no-more-assets'));
    const request = ++this.assetRequest;
    this.asset.set(null);
    if (article.type === 'voucher' && article.prices?.[0]?.vat) {
      const vat = await this.configuration.getByKey(article.prices[0].vat);
      if (request !== this.assetRequest) return;
      // Without the VAT the price has no rate, but the voucher's price and bounds are still asked, as in the old dialog
      if (vat?.payload) this.article.update(current => current ? {...current, price: {net: article.prices?.[0]?.net, vat: vat.payload.value}} : current);
    }
    const assetId = article.stocks?.[0]?.attributes?.asset;
    if (!assetId) return;
    const asset = await this.service.getAsset(assetId);
    if (request !== this.assetRequest || !asset?.payload) return;
    this.asset.set(asset.payload);
  }

  /** What the picker chose sets what goes out with the item, as the old dialog's `getParams` */
  protected onChoice(choice: AssetChoice): void {
    this.choice.set(choice);
    if (choice.seats) this.volume = {seats: choice.seats};
    if (choice.selectedTime && choice.slotQuantity) {
      this.volume = {start: new Date(choice.selectedTime.start), end: new Date(choice.selectedTime.end)};
    }
    // The day chosen is the article's start day, which the slot rule's start-day check compares with today
    if (choice.startDate) {
      const startDate = choice.startDate;
      this.article.update(article => article ? {...article, startDate} : article);
    }
    if (choice.personAmount) {
      this.article.update(article => article ? {...article, totalAmount: (choice.personAmount ?? 0) * (article.selectedAmount ?? 0)} : article);
    }
    if (choice.price) this.volume = {price: netPrice(choice.price, this.article()?.price?.vat)};
  }

  protected add(): void {
    this.addPromise.set(this.addItems());
  }

  protected close(): void {
    this.dialogRef.close();
  }

  private async addItems(): Promise<void> {
    const quantity = this.form.controls.quantity.value;
    const article = this.article();
    const articleId = this.form.controls.article.value;
    if (this.form.invalid || !article || !articleId || quantity == null || isNaN(quantity) || quantity < 1) return;

    let persons: Person[] | undefined;
    if (article.attributes?.personalisation) {
      const ref = this.dialog.open<PersonalisationDialogComponent, PersonalisationDialogData, Person[]>(PersonalisationDialogComponent, {
        data: {article, quantity: article.selectedAmount ?? quantity},
        disableClose: true,
        width: '800px',
      });
      persons = await firstValueFrom(ref.closed);
      if (!persons) return;
    }

    const orderId = this.data.orderId;
    const seats = this.volume['seats'] as string[] | undefined;
    if (seats) {
      const attributes: Record<string, unknown> = {};
      for (const seat of seats) {
        if (this.offerId) attributes['offerId'] = this.offerId;
        if (persons) attributes['personalisation'] = persons;
        const result = await this.service.addItem(orderId, articleId, 1, {seat}, attributes);
        if (!result?.success) this.juicebox.showToast('error', this.i18n.transform('no-more-assets'));
      }
    } else {
      // As the old dialog: the attributes are the volume itself, so both carry the persons and the offer
      if (persons) this.volume['personalisation'] = persons;
      const attributes = this.volume;
      if (this.offerId) attributes['offerId'] = this.offerId;
      const result = await this.service.addItem(orderId, articleId, quantity, this.volume, attributes);
      if (!result?.success) this.juicebox.showToast('error', this.i18n.transform('no-more-assets'));
    }
    this.dialogRef.close(true);
  }

  private async loadOfferArticles(offerId: string, request: number): Promise<void> {
    const articles = await this.service.getOfferArticles(offerId);
    if (request !== this.articleRequest) return;
    this.articles.set((articles ?? []).map(article => ({...article, name: article.title})));
  }
}

/** A voucher's net price: the gross price divided by one plus the VAT rate, to five decimals */
export function netPrice(gross: number, vat: number | undefined): number | undefined {
  if (vat || vat === 0) return parseFloat(Number(gross / (vat / 100 + 1)).toFixed(5));
  return undefined;
}
