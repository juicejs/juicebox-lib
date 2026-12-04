import {Component, computed, inject, signal, viewChildren} from '@angular/core';
import {SegmentedComponent, SegmentedOption} from '../../../../../ui-components';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {BillboardContentField} from './billboard-content.types';
import {BillboardContentTextComponent} from './billboard-content-text.component';

/** The sub-tabs, in the old order */
const FIELDS: readonly BillboardContentField[] = ['openingTimes', 'aboutUs', 'imprint', 'refunds', 'terms'];

/**
 * The Content tab of an opened billboard: "Opening Times", "About Us", "Imprint of the provider", "Returns, Warranties,
 * and Refunds" and "Terms and conditions of the provider" (a second level inside a tab, so an `app-segmented`), opening
 * on "Opening Times". A sub-tab is created when it is first opened and kept while the tab is open, so switching
 * sub-tabs keeps each text as it was left and asks nothing.
 * Leaving the tab with a text not saved asks first (the route's `unsavedChangesGuard` calls `hasUnsavedChanges`).
 */
@Component({
  selector: 'app-billboard-content',
  templateUrl: './billboard-content.component.html',
  styleUrl: './billboard-content.component.scss',
  imports: [SegmentedComponent, BillboardContentTextComponent],
  providers: [BillboardsTranslationPipe],
})
export class BillboardContentComponent {
  private readonly i18n = inject(BillboardsTranslationPipe);

  protected readonly selected = signal<BillboardContentField>(FIELDS[0]);
  protected readonly options: SegmentedOption<BillboardContentField>[] =
    FIELDS.map(field => ({value: field, label: String(this.i18n.transform(field))}));
  /** The sub-tabs opened since the tab opened */
  private readonly opened = signal<ReadonlySet<BillboardContentField>>(new Set([FIELDS[0]]));
  protected readonly subTabs = computed(() => {
    const opened = this.opened();
    const selected = this.selected();
    return FIELDS.map(field => ({field, opened: opened.has(field), active: field === selected}));
  });
  private readonly texts = viewChildren(BillboardContentTextComponent);

  protected select(field: BillboardContentField | null): void {
    if (!field) return;
    this.selected.set(field);
    this.opened.update(opened => opened.has(field) ? opened : new Set([...opened, field]));
  }

  /** For the unsaved changes guard: a sub-tab's text, or the additional opening times text, not saved */
  hasUnsavedChanges(): boolean {
    return this.texts().some(text => text.hasUnsavedChanges());
  }
}
