import {DialogRef} from '@angular/cdk/dialog';
import {Component, computed, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {
  ButtonComponent,
  DIALOG_DATA,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
} from '../../../../../ui-components';
import {ChannelService} from '../../../../shared/services/channel.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {readImage, RedirectImageComponent} from './redirect-image.component';
import {RedirectDialogData, RedirectValues, showSaving} from './redirects-shared';
import {ArticleRedirect} from '../../articles.types';
import {RedirectsService} from './redirects.service';

/** The tile to change, with its place among the record's tiles, as the old tabs passed it */
export interface EditRedirectDialogData extends RedirectDialogData {
  redirect: ArticleRedirect & {index: number};
}

/** The stored tile once "Update" stored it; else, closed without saving, the dialog's values */
export interface EditRedirectResult {
  success: boolean;
  payload?: ArticleRedirect;
  values?: RedirectValues;
}

/**
 * "Edit redirect": a tile's image, title and URL in the selected language, with red frames on what is empty. With the
 * image as it was, "Update" changes the stored tile's title and URL in the language; with a new image it uploads it
 * and replaces the tile. Then it sends all the record's attributes. Close, a click outside, Escape and a failed call
 * close it with its values, so the tab can tell whether the tile was changed without saving.
 */
@Component({
  selector: 'app-edit-redirect-dialog',
  templateUrl: './edit-redirect-dialog.component.html',
  styleUrl: './edit-redirect-dialog.component.scss',
  imports: [
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ButtonComponent,
    RedirectImageComponent,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class EditRedirectDialogComponent {
  private readonly dialogRef = inject<DialogRef<EditRedirectResult>>(DialogRef);
  private readonly data = inject<EditRedirectDialogData>(DIALOG_DATA);
  private readonly redirects = inject(RedirectsService);
  private readonly channels = inject(ChannelService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);

  protected readonly language = this.data.lang || this.juicebox.getLanguage();
  /** A copy of the tile, so the tab's stays as it is until stored */
  private readonly post: ArticleRedirect & {index: number} = JSON.parse(JSON.stringify(this.data.redirect));
  protected readonly tileNumber = this.post.index + 1;
  protected readonly title = signal(this.post.title?.[this.language] ?? '');
  protected readonly url = signal(this.post.url?.[this.language] ?? '');
  private readonly initialImage = this.post.image?.fullPath ?? null;
  protected readonly imageSrc = signal<string | null>(this.initialImage);
  protected readonly file = signal<File | null>(null);
  protected readonly saving = signal(false);
  /** Without `update` access to the record's channel, "Update" stays off */
  private readonly channelAllowed = this.channels.isChannelAllowed(this.data.article.attributes?.['channel'], 'update');
  protected readonly updateDisabled = computed(() =>
    !this.channelAllowed || !this.title() || !this.url() || !this.imageSrc() || this.saving());

  constructor() {
    // A click outside and Escape close it as Close does, with the dialog's values
    this.dialogRef.disableClose = true;
    this.dialogRef.backdropClick.pipe(takeUntilDestroyed()).subscribe(() => this.close());
    this.dialogRef.keydownEvents.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.key === 'Escape') this.close();
    });
  }

  protected setTitle(event: Event): void {
    this.title.set((event.target as HTMLInputElement).value);
  }

  protected setUrl(event: Event): void {
    this.url.set((event.target as HTMLInputElement).value);
  }

  protected async pick(file: File): Promise<void> {
    this.file.set(file);
    this.imageSrc.set(await readImage(file));
  }

  protected removeImage(): void {
    this.file.set(null);
    this.imageSrc.set(null);
  }

  /** Closed without saving: the dialog's values, for the tab to compare with the stored tile */
  protected close(): void {
    this.dialogRef.close({success: false, values: {title: this.title(), url: this.url(), image: this.imageSrc()}});
  }

  protected async update(): Promise<void> {
    if (this.updateDisabled()) return;
    const {article} = this.data;
    const language = this.language;
    const index = this.post.index;
    this.saving.set(true);
    const saved = showSaving(this.juicebox, this.i18n.transform('saving'));
    try {
      const tiles: ArticleRedirect[] = [...(article.attributes?.['redirects'] ?? [])];
      if (this.imageSrc() === this.initialImage) {
        // The stored tile's title and URL in the language; its other languages stay
        const stored = tiles[index];
        tiles[index] = {
          ...stored,
          title: {...stored?.title, [language]: this.title()},
          url: {...stored?.url, [language]: this.url()},
        };
      } else {
        const file = this.file();
        const media = file ? await this.redirects.storeImage(article, file, language) : null;
        if (!file || !media || !media.success) {
          this.saving.set(false);
          saved();
          this.juicebox.showToast('error', (media ? media.error : undefined) ?? '', this.i18n.transform('image_upload_failed'));
          return;
        }
        // A new image replaces the tile: the dialog's title and URL in all languages, the stored image
        tiles[index] = {
          title: {...this.post.title, [language]: this.title()},
          url: {...this.post.url, [language]: this.url()},
          imageName: file.name,
          image: media.payload,
        };
      }

      const result = await this.redirects.saveAttributes(article, {...article.attributes, redirects: tiles});
      saved();
      this.saving.set(false);
      if (result && result.success) {
        this.dialogRef.close({success: true, payload: tiles[index]});
      } else {
        this.juicebox.showToast('error', (result ? result.error : undefined) ?? '', this.i18n.transform('redirect_update_failed'));
      }
    } catch {
      saved();
      this.saving.set(false);
      this.close();
    }
  }
}
