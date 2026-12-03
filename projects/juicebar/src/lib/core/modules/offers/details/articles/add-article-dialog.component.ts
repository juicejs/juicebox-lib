import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {
  ButtonComponent,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  FormFieldComponent,
  LabelComponent,
  OptionComponent,
  SelectComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article, ArticleSearchTerm} from '../../../articles/articles.types';
import {listedName} from '../../../articles/listing/article-rows';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {OfferArticle} from './offer-articles.types';

/** What the Articles tab gives the dialog */
export interface AddArticleDialogData {
  offer: Offer;
}

/** How many of the organisation's articles are offered */
const OFFERED = 20;

/**
 * "Add article": the organisation's first 20 articles that are not archived, the oldest first, whose name in the
 * admin's language holds the text typed, each read again as a key is typed. One the offer already holds can't be
 * chosen. "Add" adds the chosen ones one after another, in the order chosen, and closes with `true`.
 */
@Component({
  selector: 'app-add-article-dialog',
  templateUrl: './add-article-dialog.component.html',
  styleUrl: './add-article-dialog.component.scss',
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
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe],
})
export class AddArticleDialogComponent implements OnInit {
  private readonly articles = inject(ArticlesService);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly data: AddArticleDialogData = inject(DIALOG_DATA);
  private readonly language = this.juicebox.getLanguage();

  protected readonly chosen = new FormControl<string[]>([], {nonNullable: true});
  private readonly chosenIds = toSignal(this.chosen.valueChanges, {initialValue: this.chosen.value});
  /** The articles found for the text typed */
  private readonly found = signal<Article[]>([]);
  /** The offer's articles, archived or not */
  private readonly inOffer = signal(new Set<string>());

  /** The articles offered, by their name like the Title column; a chosen one is not offered again */
  protected readonly options = computed(() => {
    const chosen = new Set(this.chosenIds() ?? []);
    const inOffer = this.inOffer();
    const missing = String(this.i18n.transform('missing_name_translation'));
    return this.found()
      .filter(article => !chosen.has(article._id))
      .map(article => {
        const name = listedName(article.name, this.language);
        const label = !name ? '' : name.missing ? missing : name.code ? `[${name.code}] ${name.text}` : name.text;
        const own = typeof article.name === 'object' ? article.name?.[this.language] : undefined;
        return {id: article._id, label, chosenLabel: own || label, disabled: inOffer.has(String(article._id))};
      });
  });
  protected readonly nothingChosen = computed(() => !(this.chosenIds() ?? []).length);
  protected readonly addPromise = signal<Promise<void> | null>(null);
  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  async ngOnInit(): Promise<void> {
    await Promise.all([this.search(''), this.readOfferArticles()]);
  }

  /** Each key typed reads the articles again with the field's text */
  protected async search(text: string): Promise<void> {
    const request = ++this.request;
    const filter: ArticleSearchTerm[] = [{property: 'name', fullText: true, language: this.language, term: text}];
    // As the old dialog: no filters, so the backend lists those not archived
    const result = await this.articles.fetch(0, OFFERED, {filter, filters: {} as {archived: boolean, type: string}})
      .catch(() => null);
    if (request !== this.request) return;
    this.found.set(result?.success ? result.payload?.items ?? [] : []);
  }

  protected add(): void {
    this.addPromise.set(this.addChosen());
  }

  protected close(): void {
    this.dialogRef.close();
  }

  /** The chosen articles one after another, in the order chosen, without a notice; then the dialog closes */
  private async addChosen(): Promise<void> {
    const offerId = this.data.offer._id;
    for (const articleId of this.chosen.value) {
      await this.offers.addArticle(offerId, articleId).catch(() => null);
    }
    this.chosen.setValue([]);
    this.dialogRef.close(true);
  }

  /** The ids in the offer's `articles`: those listed as not archived and those listed as archived */
  private async readOfferArticles(): Promise<void> {
    const offerId = this.data.offer._id;
    const lists = await Promise.all([
      this.offers.fetchArticles(offerId, {}).catch(() => null),
      this.offers.fetchArticles(offerId, {filters: {archived: true}}).catch(() => null),
    ]);
    const ids = lists.flatMap(list => Array.isArray(list) ? (list as OfferArticle[]).map(article => String(article._id)) : []);
    this.inOffer.set(new Set([...ids, ...(this.data.offer.articles ?? []).map(String)]));
  }
}
