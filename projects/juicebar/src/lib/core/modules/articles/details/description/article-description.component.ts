import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {AngularEditorConfig} from '@kolkov/angular-editor';
import {
  ButtonComponent,
  DialogService,
  FormFieldComponent,
  LabelComponent,
  OptionComponent,
  RichTextEditorComponent,
  SelectComponent,
  TooltipDirective,
} from '../../../../../ui-components';
import {ConfirmationDialogComponent, ConfirmationDialogData} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {FormTemplateSelectComponent} from '../../../../shared/components/form-template-select/form-template-select.component';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {SharedTranslationPipe} from '../../../../shared/i18n/shared-translation.pipe';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {ChannelService} from '../../../../shared/services/channel.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf, keepLanguage, keptLanguage, loadArticlesOptions} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';

/** The old admin's editor setup (its ANGULAR_EDITOR_CONFIG), with the lib's cleaning on: what is written is kept as HTML without what could run code */
const EDITOR_CONFIG: AngularEditorConfig = {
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
  // The editor's cleaning stays on (the old admin turned it off): what could run code is taken out, styles stay
  sanitize: true,
  toolbarPosition: 'top',
};

/**
 * The Description tab: the article's description in the editing language, in a rich text editor, and saving it. With
 * `CSconfig` the language can be chosen among the channel's languages, and Carl Stahl's description templates stand
 * under the editor, to be copied from.
 */
@Component({
  selector: 'app-article-description',
  templateUrl: './article-description.component.html',
  styleUrl: './article-description.component.scss',
  imports: [
    FormsModule,
    FormFieldComponent,
    LabelComponent,
    SelectComponent,
    OptionComponent,
    TooltipDirective,
    RichTextEditorComponent,
    ButtonComponent,
    PromiseButtonDirective,
    FormTemplateSelectComponent,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticleDescriptionComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  private readonly channels = inject(ChannelService);

  protected readonly editorConfig = EDITOR_CONFIG;
  protected readonly article = signal<Article | null>(null);
  protected readonly carlStahl = signal(false);
  /** The channel's languages, offered with `CSconfig` */
  protected readonly allowedLanguages = signal<Array<{code: string; name: string}>>([]);
  /** The editing language */
  protected readonly language = signal<string | null>(null);
  /** The editor's text in the editing language */
  protected readonly text = signal<string | undefined>(undefined);
  /** "Description saved" above the editor, once saved */
  protected readonly saved = signal(false);
  protected readonly savePromise = signal<Promise<void> | null>(null);
  /** The article's descriptions as loaded; one in the admin's language for an article without any */
  private descriptions: Record<string, string> = {};

  /** With `CSconfig`, off without channel access to `update` in the article's channel or without an editing language */
  /** `update` access to the article's channel (always where channel access is not set), read when the article is read */
  private readonly channelUpdate = signal(false);
  protected readonly saveDisabled = computed(() => this.carlStahl() && (!this.channelUpdate() || !this.language()));
  protected readonly fetchTemplates = (language: string) => this.channels.fetchTemplates(language);

  async ngOnInit(): Promise<void> {
    const id = articleIdOf(this.route);
    const options = await loadArticlesOptions(this.configuration);
    this.carlStahl.set(!!options.CSconfig);
    if (!id) return;
    const result = await this.articles.get(id);
    if (!result?.success || !result.payload) return;
    const article = result.payload;

    const adminLanguage = this.juicebox.getLanguage();
    const channel = article.attributes?.['channel'];
    const allowed = channel ? await this.channels.getAllowedLocalesFromChannel(channel) : [];
    const kept = keptLanguage();
    const language = kept && allowed.includes(kept) ? kept : adminLanguage;
    keepLanguage(language);

    this.descriptions = typeof article.description === 'object' && article.description
      ? {...article.description}
      : {[adminLanguage]: ''};
    this.allowedLanguages.set(allowed.map(code => ({code, name: String(this.i18n.transform(code))})));
    this.language.set(language);
    this.text.set(this.descriptions[language]);
    this.article.set(article);
    this.channelUpdate.set(this.channels.isChannelAllowed(article?.attributes?.['channel'], 'update'));

    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.autoLanguage.transform(article.name) + ' - ' + this.i18n.transform('description'),
      link: ARTICLES_URL,
    });
  }

  /** Keeps the language chosen and loads the page again, without asking about the text not saved */
  protected changeLanguage(language: string): void {
    keepLanguage(language);
    this.reload();
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  /** Leaving with the editor's text other than the description asks first; Cancel, the × and a click outside stay */
  canDeactivate(): Promise<boolean> | boolean {
    const language = this.language();
    if (!language || this.text() === this.descriptions[language]) return true;
    const i18n = new SharedTranslationPipe(this.juicebox);
    const dialogRef = this.dialog.open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {
      data: {action: i18n.transform('continue_without_saving_changes')},
    });
    return new Promise<boolean>(resolve => dialogRef.closed.subscribe(result => resolve(result === true)));
  }

  /** Loads the page again */
  protected reload(): void {
    window.location.reload();
  }

  /** The description in the editing language, sent only where that language has one, with Public and Archived as loaded */
  private async store(): Promise<void> {
    const article = this.article();
    const language = this.language();
    if (!article || !language) return;
    const description = this.text();
    const result = await this.articles.put(article._id, {
      ...(description !== undefined ? {description} : {}),
      public: article.public,
      archived: article.archived,
    }, language);
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform(result?.error), this.i18n.transform('error'));
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('description_updated'), this.i18n.transform('success'));
    this.saved.set(true);
    this.reload();
  }
}
