import {InjectionToken, Signal, WritableSignal} from '@angular/core';
import {Article} from '../../articles/articles.types';
import {Offer} from '../offers.types';

/**
 * What the "Edit article" dialog gives its tabs: the article as the dialog read it (one copy for all tabs; a tab that
 * changes it for the others sets it anew) and the offer it belongs to.
 */
export interface ArticleDialogContext {
  readonly article: WritableSignal<Article | null>;
  readonly offer: Offer;
}

export const ARTICLE_DIALOG_CONTEXT = new InjectionToken<ArticleDialogContext>('ArticleDialogContext');

/**
 * A tab of the "Edit article" dialog. The dialog finds the open tab by this class (each tab provides itself as it:
 * `{provide: ArticleDialogTab, useExisting: forwardRef(() => TheTabComponent)}`); the footer's "Save" calls `save`,
 * and is off while `saveDisabled` is true. A tab with nothing to save (Media, Visitors …) saves nothing.
 */
export abstract class ArticleDialogTab {
  /** What "Save" does on this tab; resolves when it is done, whatever the answer (the tab shows its own notices) */
  abstract save(): Promise<void>;
  /** "Save" is off while this is true (Hardticket while its form is invalid); undefined keeps it on */
  readonly saveDisabled?: Signal<boolean>;
}
