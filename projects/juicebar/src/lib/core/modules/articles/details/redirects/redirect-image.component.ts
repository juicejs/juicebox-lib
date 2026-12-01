import {Component, computed, input, output} from '@angular/core';
import {IconComponent} from '../../../../../ui-components';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';

/**
 * A redirect dialog's image, 200 pixels square: "Add image" on it chooses an image file, the × at its corner removes
 * the image; the chosen file's name under it. The dialog keeps the file and the image's address.
 */
@Component({
  selector: 'app-redirect-image',
  templateUrl: './redirect-image.component.html',
  styleUrl: './redirect-image.component.scss',
  imports: [IconComponent, ArticlesTranslationPipe],
})
export class RedirectImageComponent {
  /** The image's address: the stored one, or the chosen file's; none without an image */
  readonly src = input<string | null>(null);
  readonly fileName = input('');
  /** A red frame while there is no image (the Edit dialog) */
  readonly markMissing = input(false);
  readonly picked = output<File>();
  readonly removed = output<void>();

  protected readonly missing = computed(() => this.markMissing() && !this.src());

  protected select(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.picked.emit(file);
  }
}

/** A chosen image file as an address the dialog can show */
export function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
