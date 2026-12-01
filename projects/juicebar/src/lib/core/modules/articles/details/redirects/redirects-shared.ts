import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticleRedirect, ArticleTexts} from '../../articles.types';

/** The article whose tiles the dialogs change */
export interface RedirectOwner {
  _id: string;
  name?: ArticleTexts;
  active?: boolean;
  attributes?: Record<string, any>;
}

/** What the Add and Edit dialogs are opened with, as the old dialogs' inputs */
export interface RedirectDialogData {
  article: RedirectOwner;
  /** The selected language; the admin's where none is given */
  lang?: string;
}

/** A tile's title, URL and image address (none where removed) as a dialog shows them */
export interface RedirectValues {
  title: string;
  url: string;
  image: string | null;
}

/** The tab offers "Add new" up to this many tiles */
export const MAX_REDIRECTS = 4;

/** The media collection a tile's image is stored in */
export const REDIRECTS_COLLECTION = 'articles.redirects';

/** A tile's values in a language, as a dialog starts from them */
export function redirectValuesOf(tile: ArticleRedirect, language: string): RedirectValues {
  return {title: tile.title?.[language] ?? '', url: tile.url?.[language] ?? '', image: tile.image?.fullPath ?? null};
}

/** Whether a dialog's title, URL or image in its language differ from the stored tile's */
export function tileChanged(stored: ArticleRedirect, values: RedirectValues, language: string): boolean {
  const original = redirectValuesOf(stored, language);
  return values.title !== original.title || values.url !== original.url || values.image !== original.image;
}

/** "Saving..." while a dialog saves, as the old dialogs showed it; the returned function takes it away */
export function showSaving(juicebox: JuiceboxService, saving: string): () => void {
  const notice = juicebox.showToast('info', `${saving}...`);
  // The snackbar closes on its `dismissed`, which its own × emits
  return () => notice?.dismissed.emit();
}

/** A failed call's message */
export function failureMessageOf(error: unknown): string {
  return error instanceof Object && 'message' in error ? String(error.message) : String(error);
}
