import {Component, computed, forwardRef, inject, OnInit, signal} from '@angular/core';
import {FormFieldComponent, LabelComponent, OptionComponent, SelectComponent} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {textIn} from '../../offers-shared';
import {RelatedArticles} from '../../offers.types';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';

/** An article's short description in the admin's language; empty where it has none there */
function shortDescriptionIn(article: Article, language: string): string {
  const texts = article.shortDescription;
  return texts && typeof texts === 'object' ? texts[language] ?? '' : '';
}

/** An article as the choice offers it: its name, and its short description after a space where it has one */
export function optionLabel(article: Article, language: string): string {
  const description = shortDescriptionIn(article, language);
  return textIn(article.name, language) + (description ? ' ' + description : '');
}

/** A chosen article as the old choice showed it: its name, a space, and another space and its short description */
export function chosenLabel(article: Article, language: string): string {
  const description = shortDescriptionIn(article, language);
  return textIn(article.name, language) + ' ' + (description ? ' ' + description : '');
}

/**
 * The Related Articles tab of "Edit article", for an article of type `event` with the `related_articles` option: the
 * articles related to this one, chosen among the offer's articles. The dialog's "Save" stores their ids in the article's
 * `related_articles` attribute through the articles service. It reads the dialog's article each time it opens.
 */
@Component({
  selector: 'app-offer-article-related-articles',
  templateUrl: './offer-article-related-articles.component.html',
  styleUrl: './offer-article-related-articles.component.scss',
  imports: [FormFieldComponent, LabelComponent, SelectComponent, OptionComponent, OffersTranslationPipe],
  providers: [
    OffersTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleRelatedArticlesComponent)},
  ],
})
export class OfferArticleRelatedArticlesComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly articles = inject(ArticlesService);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  /** The related articles as read when the tab opened, for the name of one that is not among the offer's */
  private readonly read = signal<Article[]>([]);
  /** The chosen articles' ids, in their order */
  protected readonly chosen = signal<string[]>([]);
  /** The offer's articles not archived, newest first */
  private readonly offerArticles = signal<Article[]>([]);
  private readonly typedText = signal('');
  /**
   * The offer's articles narrowed to those whose name contains the text typed, in any case, each listed by its option
   * label and shown chosen by its chip label; a chosen article that is not among them keeps its chip (the select hides
   * the chosen ones from the list, as the old `hideSelected` did)
   */
  protected readonly options = computed(() => {
    const text = this.typedText().toLowerCase();
    const listed = this.offerArticles()
      .filter(article => !text || textIn(article.name, this.language).toLowerCase().includes(text));
    const listedIds = new Set(listed.map(article => article._id));
    const chosenElsewhere = this.read().filter(article => this.chosen().includes(article._id) && !listedIds.has(article._id));
    return [...listed, ...chosenElsewhere].map(article => ({
      id: article._id,
      label: optionLabel(article, this.language),
      chosenLabel: chosenLabel(article, this.language),
    }));
  });
  /** The related articles are read: until then "Save" sends nothing */
  private readonly loaded = signal(false);

  async ngOnInit(): Promise<void> {
    const article = this.context.article();
    if (!article) return;
    const ids: string[] = article.attributes?.['related_articles'] ?? [];
    const [related, offerArticles] = await Promise.all([
      this.readRelated(ids),
      this.offers.fetchArticles(this.context.offer._id, {}).catch(() => []),
    ]);
    this.read.set(related);
    this.chosen.set(related.map(listed => listed._id));
    this.offerArticles.set(Array.isArray(offerArticles) ? offerArticles : []);
    this.loaded.set(true);
  }

  protected typed(text: string): void {
    this.typedText.set(text);
  }

  /** The chosen articles, in the order they were chosen; the × of a chip or of the field takes them out */
  protected choose(ids: string[] | null): void {
    this.chosen.set(ids ?? []);
    this.typedText.set('');
  }

  /** The chosen articles' ids as the article's `related_articles`; its other attributes stay */
  async save(): Promise<void> {
    const article = this.context.article();
    if (!article || !this.loaded()) return;
    const attributes: RelatedArticles = {related_articles: this.chosen()};
    const result = await this.articles.updateAttributes(article._id, attributes).catch(() => null);
    if (!result) {
      this.juicebox.showToast('error', this.i18n.transform('error'));
      return;
    }
    if (!result.success) {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.i18n.transform(result.error));
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('related_articles_updated'));
  }

  /** The related articles, read one by one in their order; one that is not found is left out */
  private async readRelated(ids: string[]): Promise<Article[]> {
    const found: Article[] = [];
    for (const id of ids) {
      const result = await this.articles.get(id).catch(() => null);
      if (result?.payload?._id) found.push(result.payload);
    }
    return found;
  }
}
