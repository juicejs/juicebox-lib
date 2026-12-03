import {Component, forwardRef, inject, OnInit, signal} from '@angular/core';
import {MediaComponent} from '../../../../shared/components/media/media.component';
import {MediaFile, MediaUpdate} from '../../../../shared/components/media/media.types';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {AssetContentService} from './asset-content.service';

/** The media types whose file becomes the `card` or the `media` of the asset of the article's first stock */
const ASSET_CONTENT: Record<string, string> = {
  'ticket:card': 'card',
  'coupon:card': 'card',
  'ticket:media': 'media',
  'coupon:media': 'media',
};

/**
 * The Media tab of "Edit article": the article's files under the media collection `articles`, read through the
 * articles service. A ticket's or coupon's card and media image also become the content of the article's asset. The
 * article is read again after each change; the dialog shows no "Save" here, and the tab saves nothing.
 */
@Component({
  selector: 'app-offer-article-media',
  templateUrl: './offer-article-media.component.html',
  styleUrl: './offer-article-media.component.scss',
  imports: [MediaComponent],
  providers: [
    OffersTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleMediaComponent)},
  ],
})
export class OfferArticleMediaComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly articles = inject(ArticlesService);
  private readonly assetContent = inject(AssetContentService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);

  protected readonly articleId = this.context.article()?._id ?? null;
  /** The article as the tab read it */
  protected readonly record = signal<Article | null>(null);

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  /** Nothing to save */
  async save(): Promise<void> {}

  /**
   * An upload: a card or media image of a ticket or coupon becomes that content of the first stock's asset (where the
   * stock has attributes); the file is added to the article and "Image was added" shows, whatever the answer
   */
  protected async added(file: MediaFile): Promise<void> {
    if (!this.articleId) return;
    const stock = this.record()?.stocks?.[0];
    const property = ASSET_CONTENT[file.key ?? ''];
    if (stock?.attributes && property) {
      await this.assetContent.setContentProperty(stock.attributes['asset'], property, {type: 'image', value: file.fullPath})
        .catch(() => null);
    }
    await this.articles.addMedia(this.articleId, file).catch(() => null);
    this.juicebox.showToast('success', this.i18n.transform('image_was_added'));
    await this.reload();
  }

  /** A removal the staff member confirmed: no notice */
  protected async removed(file: MediaFile): Promise<void> {
    if (!this.articleId) return;
    await this.articles.removeMedia(this.articleId, file).catch(() => null);
    await this.reload();
  }

  /** A refusal shows the backend's error as it is, and the article is not read again */
  protected async updated({reference, data}: MediaUpdate): Promise<void> {
    if (!this.articleId) return;
    const result = await this.articles.updateMedia(this.articleId, reference, data).catch(() => null);
    if (!result?.success) {
      this.juicebox.showToast('error', result?.error ?? '');
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('media_was_updated'));
    await this.reload();
  }

  private async reload(): Promise<void> {
    if (!this.articleId) return;
    const result = await this.articles.get(this.articleId).catch(() => null);
    if (result?.payload) this.record.set(result.payload);
  }
}
