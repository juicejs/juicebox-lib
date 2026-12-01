import {DialogRef} from '@angular/cdk/dialog';
import {Component, computed, inject, signal} from '@angular/core';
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
import {failureMessageOf, RedirectDialogData, showSaving} from './redirects-shared';
import {ArticleRedirect} from '../../articles.types';
import {RedirectsService} from './redirects.service';

/** How "Add" ended; closed without adding, the dialog has no result */
export interface AddRedirectResult {
  success: boolean;
  error?: string;
}

/**
 * "Add redirect": a new tile in the selected language from an image, a title and a URL. "Add" uploads the image to the
 * media collection of the record's redirects, then sends all the record's attributes with the tile added, and closes
 * with how it went. Close, a click outside and Escape close it without a result.
 */
@Component({
  selector: 'app-add-redirect-dialog',
  templateUrl: './add-redirect-dialog.component.html',
  styleUrl: './add-redirect-dialog.component.scss',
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
export class AddRedirectDialogComponent {
  private readonly dialogRef = inject<DialogRef<AddRedirectResult>>(DialogRef);
  private readonly data = inject<RedirectDialogData>(DIALOG_DATA);
  private readonly redirects = inject(RedirectsService);
  private readonly channels = inject(ChannelService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);

  protected readonly language = this.data.lang || this.juicebox.getLanguage();
  protected readonly tileNumber = (this.data.article.attributes?.['redirects']?.length || 0) + 1;
  protected readonly title = signal('');
  protected readonly url = signal('');
  protected readonly file = signal<File | null>(null);
  protected readonly imageSrc = signal<string | null>(null);
  protected readonly saving = signal(false);
  /** Without `update` access to the record's channel, "Add" stays off */
  private readonly channelAllowed = this.channels.isChannelAllowed(this.data.article.attributes?.['channel'], 'update');
  protected readonly addDisabled = computed(() =>
    !this.channelAllowed || !this.title() || !this.url() || !this.imageSrc() || this.saving());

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

  protected close(): void {
    this.dialogRef.close();
  }

  protected async add(): Promise<void> {
    const file = this.file();
    if (!file || this.addDisabled()) return;
    const {article} = this.data;
    this.saving.set(true);
    const saved = showSaving(this.juicebox, this.i18n.transform('saving'));
    let result: AddRedirectResult;
    try {
      const media = await this.redirects.storeImage(article, file, this.language);
      if (media && media.success) {
        const tile: ArticleRedirect = {
          url: {[this.language]: this.url()},
          title: {[this.language]: this.title()},
          image: media.payload,
          imageName: file.name,
        };
        const attributes = {...article.attributes, redirects: [...(article.attributes?.['redirects'] ?? []), tile]};
        const stored = await this.redirects.saveAttributes(article, attributes);
        result = stored && stored.success
          ? {success: true}
          : {success: false, error: (stored ? stored.error : undefined) ?? this.i18n.transform('redirect_failed')};
      } else {
        result = {success: false, error: this.i18n.transform('redirect_failed')};
      }
    } catch (error) {
      result = {success: false, error: failureMessageOf(error)};
    }
    this.saving.set(false);
    saved();
    this.dialogRef.close(result);
  }
}
