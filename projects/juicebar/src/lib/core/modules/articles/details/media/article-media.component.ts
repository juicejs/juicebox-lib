import {Component, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {MediaComponent} from '../../../../shared/components/media/media.component';
import {MediaFile, MediaRecord, MediaUpdate} from '../../../../shared/components/media/media.types';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';

/**
 * The Media tab: the article's files under the media collection `articles`, in the shared media component. An
 * upload is added to the article, an edit saved on it and a removal taken off it; the article is read again after each.
 */
@Component({
  selector: 'app-article-media',
  templateUrl: './article-media.component.html',
  styleUrl: './article-media.component.scss',
  imports: [MediaComponent],
  providers: [ArticlesTranslationPipe],
})
export class ArticleMediaComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  protected readonly articleId = articleIdOf(this.route);
  protected readonly record = signal<MediaRecord | null>(null);

  async ngOnInit(): Promise<void> {
    if (!this.articleId) return;
    const result = await this.articles.get(this.articleId);
    if (!result?.payload) return;
    this.record.set(result.payload);
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: `${this.autoLanguage.transform(result.payload.name)} - ${this.i18n.transform('media')}`,
      link: ARTICLES_URL,
    });
  }

  /** "Image was added" shows whatever the backend answered */
  protected async added(file: MediaFile): Promise<void> {
    if (!this.articleId) return;
    await this.articles.addMedia(this.articleId, file);
    this.juicebox.showToast('success', this.i18n.transform('image_was_added'));
    await this.reload();
  }

  /** No notice */
  protected async removed(file: MediaFile): Promise<void> {
    if (!this.articleId) return;
    await this.articles.removeMedia(this.articleId, file);
    await this.reload();
  }

  /** A refusal shows the backend's error as it is, and the article is not read again */
  protected async updated({reference, data}: MediaUpdate): Promise<void> {
    if (!this.articleId) return;
    const result = await this.articles.updateMedia(this.articleId, reference, data);
    if (!result?.success) {
      this.juicebox.showToast('error', result?.error);
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('media_was_updated'));
    await this.reload();
  }

  private async reload(): Promise<void> {
    if (!this.articleId) return;
    const result = await this.articles.get(this.articleId);
    if (result?.payload) this.record.set(result.payload);
  }
}
