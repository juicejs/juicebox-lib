import {Component, DestroyRef, forwardRef, inject} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {FormFieldComponent, InputDirective, LabelComponent} from '../../../../../ui-components';
import {ArticlesService} from '../../../articles/articles.service';
import {Article, ArticleStock} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {FirstStockChange} from '../../offers.types';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';

/** The first stock's numbers the tab shows, in its order, with their labels */
export const STOCK_FIELDS = [
  {prop: 'quantity', label: 'quantity'},
  {prop: 'withdrawn', label: 'withdrawn'},
  {prop: 'purchaseLimit', label: 'purchase_limit'},
  {prop: 'minimumPurchaseLimit', label: 'minimum_purchase_limit'},
  {prop: 'total', label: 'total'},
] as const;

type StockNumber = (typeof STOCK_FIELDS)[number]['prop'];

/** A number cut to a whole one, as `parseInt` did; empty for one that is not a number */
function whole(value: number | null | undefined): number | null {
  const cut = parseInt(String(value), 10);
  return Number.isNaN(cut) ? null : cut;
}

/**
 * What the dialog's "Save" sends for the first stock: its quantity as given, its withdrawn quantity as it is, its
 * purchase limits and total cut to whole numbers (empty ones sent empty) and its attributes as they are
 */
export function firstStockChange(stock: ArticleStock, values: Record<StockNumber, number | null>): FirstStockChange {
  const attributes: Record<string, unknown> = {};
  for (const key of Object.keys(stock.attributes ?? {})) attributes[key] = stock.attributes![key];
  return {
    index: 0,
    attributes,
    quantity: values.quantity,
    withdrawn: stock.withdrawn,
    purchaseLimit: whole(values.purchaseLimit),
    minimumPurchaseLimit: whole(values.minimumPurchaseLimit),
    total: whole(values.total),
  };
}

/**
 * The Stocks tab of "Edit article": the article's first stock as a form, its attributes shown but not changed. What is
 * typed goes into the dialog's article, so it stays when another tab is opened; the dialog's "Save" sends the first
 * stock through the articles service, without a notice. An article without stocks shows no fields and sends nothing.
 */
@Component({
  selector: 'app-offer-article-stocks',
  templateUrl: './offer-article-stocks.component.html',
  styleUrl: './offer-article-stocks.component.scss',
  imports: [ReactiveFormsModule, FormFieldComponent, LabelComponent, InputDirective, OffersTranslationPipe],
  providers: [{provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleStocksComponent)}],
})
export class OfferArticleStocksComponent implements ArticleDialogTab {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly articles = inject(ArticlesService);

  private readonly stock: ArticleStock | undefined = this.context.article()?.stocks?.[0];
  /** An article without stocks shows no fields */
  protected readonly hasStock = !!this.stock;
  protected readonly fields = STOCK_FIELDS;
  protected readonly form = new FormGroup({
    quantity: new FormControl<number | null>(this.stock?.quantity ?? null),
    withdrawn: new FormControl<number | null>({value: this.stock?.withdrawn ?? null, disabled: true}),
    purchaseLimit: new FormControl<number | null>(this.stock?.purchaseLimit ?? null),
    minimumPurchaseLimit: new FormControl<number | null>(this.stock?.minimumPurchaseLimit ?? null),
    total: new FormControl<number | null>(this.stock?.total ?? null),
  });
  /** The first stock's attributes, each by its key, as text */
  protected readonly attributes = Object.entries(this.stock?.attributes ?? {})
    .map(([key, value]) => ({key, text: value == null ? '' : String(value)}));

  constructor() {
    // What is typed stays in the dialog's article for when the tab is opened again
    this.form.valueChanges.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.keepTyped());
  }

  async save(): Promise<void> {
    const article = this.context.article();
    const stock = article?.stocks?.[0];
    if (!article || !stock) return;
    const change = firstStockChange(stock, this.form.getRawValue());
    // As the old tab: no notice, and a refusal is not reported
    await this.articles.updateSelectedStock(article._id, change).catch(() => undefined);
  }

  private keepTyped(): void {
    const {quantity, purchaseLimit, minimumPurchaseLimit, total} = this.form.getRawValue();
    this.context.article.update(article => {
      if (!article?.stocks?.length) return article;
      const [first, ...others] = article.stocks;
      const stocks = [{...first, quantity, purchaseLimit, minimumPurchaseLimit, total}, ...others];
      return {...article, stocks} as Article;
    });
  }
}
