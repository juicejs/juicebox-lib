import {DOCUMENT} from '@angular/common';
import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {firstValueFrom} from 'rxjs';
import {
  ButtonComponent,
  DialogService,
  FormFieldComponent,
  IconComponent,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  TooltipDirective,
} from '../../../../../ui-components';
import {
  ConfirmationDialogComponent,
  ConfirmationDialogData,
} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import {SharedTranslationPipe} from '../../../../shared/i18n/shared-translation.pipe';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {ChannelService} from '../../../../shared/services/channel.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf, editingLanguage, keepLanguage} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AddRedirectDialogComponent, AddRedirectResult} from './add-redirect-dialog.component';
import {EditRedirectDialogComponent, EditRedirectDialogData, EditRedirectResult} from './edit-redirect-dialog.component';
import {MAX_REDIRECTS, RedirectDialogData, tileChanged} from './redirects-shared';
import {ArticleRedirect} from '../../articles.types';

/** A tile as the tab shows it, in the selected language */
interface TileView {
  index: number;
  number: number;
  image: string | null;
  title: string;
  url: string;
  missing: boolean;
}

/**
 * Carl Stahl's Redirects tab: the article's tiles (its `redirects` attribute) in the selected language, "Add new" up to
 * four tiles, a tile's Edit dialog and its removal. Another language is kept as `selectedLang` and reloads the page.
 * A tile changed in its dialog and closed without saving is marked, and leaving the tab then asks first.
 */
@Component({
  selector: 'app-article-redirects',
  templateUrl: './article-redirects.component.html',
  styleUrl: './article-redirects.component.scss',
  imports: [
    FormFieldComponent,
    LabelComponent,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    IconComponent,
    TooltipDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticleRedirectsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly articles = inject(ArticlesService);
  private readonly channels = inject(ChannelService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  protected readonly article = signal<Article | null>(null);
  protected readonly languages = signal<string[]>([]);
  protected readonly language = signal('');
  /** Copies of the stored tiles, compared with a dialog's values */
  private readonly redirects = signal<ArticleRedirect[]>([]);
  /** The tiles changed in their dialog and closed without saving */
  private readonly marked = signal<ReadonlySet<number>>(new Set());
  private request = 0;

  protected readonly tiles = computed<TileView[]>(() => {
    const language = this.language();
    return this.redirects().map((tile, index) => {
      const title = tile.title?.[language] ?? '';
      const url = tile.url?.[language] ?? '';
      return {index, number: index + 1, image: tile.image?.fullPath ?? null, title, url, missing: !title || !url};
    });
  });
  /** `update` access to the article's channel, read when the article is read; without it "Add new" is off whatever else */
  private readonly channelAllowed = signal(false);
  protected readonly addDisabled = computed(() => !this.channelAllowed() || this.redirects().length >= MAX_REDIRECTS);
  protected readonly addTooltip = computed(() =>
    this.redirects().length === MAX_REDIRECTS ? String(this.i18n.transform('max_redirects_reached')) : '');

  ngOnInit(): void {
    void this.start();
  }

  /** Leaving with a tile marked as changed asks first (unsavedChangesGuard) */
  canDeactivate(): Promise<boolean> | boolean {
    if (!this.marked().size) return true;
    const ref = this.dialog.open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {
      data: {action: new SharedTranslationPipe(this.juicebox).transform('continue_without_saving_changes')},
    });
    return firstValueFrom(ref.closed).then(result => result === true);
  }

  /** Another language is kept for the next visit, and the page is loaded again in it */
  protected changeLanguage(language: string): void {
    keepLanguage(language);
    this.reloadPage();
  }

  protected add(): void {
    const article = this.article();
    if (!article) return;
    this.dialog.open<AddRedirectDialogComponent, RedirectDialogData, AddRedirectResult>(AddRedirectDialogComponent, {
      data: {article, lang: this.language()},
      width: '720px',
    }).closed.subscribe(result => {
      if (!result) return;
      const number = this.redirects().length + 1;
      if (result.success) {
        this.juicebox.showToast('success', `${this.i18n.transform('successfully_added_tile')} ${number}`);
      } else {
        this.juicebox.showToast('warning', result.error ?? '', `${this.i18n.transform('adding_tile_failed')} ${number}`);
      }
      void this.load();
    });
  }

  protected edit(index: number): void {
    const article = this.article();
    const tile = this.redirects()[index];
    if (!article || !tile) return;
    this.dialog.open<EditRedirectDialogComponent, EditRedirectDialogData, EditRedirectResult>(EditRedirectDialogComponent, {
      data: {article, lang: this.language(), redirect: {...tile, index}},
      width: '720px',
    }).closed.subscribe(result => {
      if (result?.success && result.payload) {
        const payload = result.payload;
        this.redirects.update(tiles => tiles.map((stored, i) => i === index ? payload : stored));
        this.mark(index, false);
        this.juicebox.showToast('success', `${this.i18n.transform('successfully_edited_tile')} ${index + 1}`);
        void this.load();
      } else if (result?.values) {
        this.mark(index, tileChanged(tile, result.values, this.language()));
      }
    });
  }

  protected remove(index: number): void {
    const number = index + 1;
    this.dialog.open<ConfirmationDialogComponent, ConfirmationDialogData, boolean>(ConfirmationDialogComponent, {
      data: {action: `${this.i18n.transform('remove_tile')} ${number}`},
    }).closed.subscribe(async confirmed => {
      const article = this.article();
      if (!confirmed || !article) return;
      const title = this.redirects()[index]?.title?.[this.language()] ?? '';
      const stored: ArticleRedirect[] = article.attributes?.['redirects'] ?? [];
      let success = false;
      try {
        const result = await this.articles.updateAttributes(article._id, {
          ...article.attributes,
          redirects: stored.filter((_, i) => i !== index),
        });
        success = !!result?.success;
      } catch {
        success = false;
      }
      if (success) {
        this.juicebox.showToast('success', title, `${this.i18n.transform('successfully_removed_tile')} ${number}`);
      } else {
        this.juicebox.showToast('error', title, `${this.i18n.transform('failed_to_delete_tile')} ${number}`);
      }
      await this.load();
    });
  }

  /** The page loaded again, in the kept language */
  protected reloadPage(): void {
    this.document.location.reload();
  }

  private async start(): Promise<void> {
    const article = await this.load();
    if (!article) return;
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.autoLanguage.transform(article.name),
      link: ARTICLES_URL,
    });
  }

  /** The article, its languages and its tiles, read again; the marks are dropped */
  private async load(): Promise<Article | null> {
    const id = articleIdOf(this.route);
    if (!id) return null;
    const request = ++this.request;
    const result = await this.articles.get(id);
    if (request !== this.request || !result?.success || !result.payload) return null;
    const article = result.payload;
    const {language, allowed} = await editingLanguage(this.channels, article, this.juicebox.getLanguage());
    if (request !== this.request) return null;
    this.article.set(article);
    this.channelAllowed.set(this.channels.isChannelAllowed(article?.attributes?.['channel'], 'update'));
    this.languages.set(allowed);
    this.language.set(language);
    this.redirects.set(JSON.parse(JSON.stringify(article.attributes?.['redirects'] ?? [])));
    this.marked.set(new Set());
    return article;
  }

  private mark(index: number, changed: boolean): void {
    this.marked.update(marked => {
      const next = new Set(marked);
      if (changed) next.add(index);
      else next.delete(index);
      return next;
    });
  }
}
