import {Component, DestroyRef, forwardRef, inject, OnInit, signal} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {AngularEditorConfig} from '@kolkov/angular-editor';
import {RichTextEditorComponent} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticleTexts} from '../../../articles/articles.types';
import {ArticlesTranslationPipe} from '../../../articles/i18n/articles.translation';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {textInLanguage} from '../../offers-shared';

/**
 * The admin's shared editor settings (the old ANGULAR_EDITOR_CONFIG): its toolbar on top, spell checking, its fonts and
 * styles. The lib's editor keeps its cleaning on: what is written is kept as HTML without what could run code.
 */
export const DESCRIPTION_EDITOR_CONFIG: AngularEditorConfig = {
  editable: true,
  spellcheck: true,
  enableToolbar: true,
  showToolbar: true,
  defaultParagraphSeparator: '',
  fonts: [
    {class: 'arial', name: 'Arial'},
    {class: 'times-new-roman', name: 'Times New Roman'},
    {class: 'calibri', name: 'Calibri'},
    {class: 'comic-sans-ms', name: 'Comic Sans MS'},
  ],
  customClasses: [
    {name: 'quote', class: 'quote'},
    {name: 'redText', class: 'redText'},
    {name: 'titleText', class: 'titleText', tag: 'h1'},
  ],
  sanitize: true,
  toolbarPosition: 'top',
};

/**
 * The Description tab of "Edit article": the description in the admin's language in a rich text editor, without an
 * insert-image button. The dialog's "Save" stores it through the offers service, the other languages staying.
 */
@Component({
  selector: 'app-offer-article-description',
  templateUrl: './offer-article-description.component.html',
  styleUrl: './offer-article-description.component.scss',
  imports: [ReactiveFormsModule, RichTextEditorComponent, OffersTranslationPipe],
  providers: [
    OffersTranslationPipe,
    ArticlesTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleDescriptionComponent)},
  ],
})
export class OfferArticleDescriptionComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  /** The backend's errors are the articles module's labels */
  private readonly articlesI18n = inject(ArticlesTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  protected readonly editorConfig = DESCRIPTION_EDITOR_CONFIG;
  protected readonly text = new FormControl<string>('', {nonNullable: true});
  private readonly articleId = signal<string | null>(null);
  /** The text the tab opened with */
  private opened = '';

  constructor() {
    // What is typed stays on the dialog's article for the other tabs
    inject(DestroyRef).onDestroy(() => this.keepTyped());
  }

  ngOnInit(): void {
    const article = this.context.article();
    if (!article) return;
    this.opened = textInLanguage(article.description, this.language);
    this.text.setValue(this.opened);
    this.articleId.set(article._id);
  }

  /** The dialog's "Save": the editor's text as the description in the admin's language, changed or not */
  async save(): Promise<void> {
    const articleId = this.articleId();
    if (!articleId) return;
    const result = await this.offers.updateArticle(articleId, {description: {[this.language]: this.text.value}})
      .catch(() => null);
    if (result?.success) {
      this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('description_saved'));
    } else {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.articlesI18n.transform(result?.error));
    }
  }

  private keepTyped(): void {
    const text = this.text.value;
    if (text === this.opened) return;
    this.context.article.update(article => article && {
      ...article,
      description: {...(article.description && typeof article.description === 'object' ? article.description : {}), [this.language]: text},
    });
  }
}
