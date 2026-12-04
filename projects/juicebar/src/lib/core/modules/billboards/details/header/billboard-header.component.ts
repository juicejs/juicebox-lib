import {Component, DestroyRef, computed, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  CheckboxComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  OptionComponent,
  SelectComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {CategoriesService} from '../../../categories/categories.service';
import {billboardIdOf} from '../../billboards-shared';
import {BillboardsService} from '../../billboards.service';
// The record's header part, aliased: this page's class, which the route loads, has its name
import {Billboard, BillboardHeaderComponent as HeaderPart} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {billboardCrumb, readBillboard} from '../details-tab/billboard-crumb';
import {Choice} from '../details-tab/billboard-details-tab.component';
import {HeaderRow} from './billboard-header.types';

/** The parts the page lists, in this order, with their labels until the billboard has its own */
const DEFAULT_PARTS: readonly HeaderPart[] = [
  {name: 'home', label: {'en_GB': 'Home', 'de_DE': 'Home'}},
  {name: 'first', label: {'en_GB': 'Articles', 'de_DE': 'Articles'}},
  {name: 'second', label: {'en_GB': 'Offers', 'de_DE': 'Offers'}},
  {name: 'third', label: {'en_GB': 'Categories', 'de_DE': 'Kategorien'}},
  {name: 'about', label: {'en_GB': 'About us', 'de_DE': 'Über uns'}},
];
const DEFAULT_NAMES = new Set(DEFAULT_PARTS.map(part => part.name));
/** The Home part added to a billboard without one */
const HOME_PART: HeaderPart = {name: 'home', label: {'en_GB': 'Home', 'de_DE': 'Home'}, type: {label: 'Home', link: '/home'}};
/** The types a part can have, each with the label it shows */
const TYPES = [
  {value: 'Articles', label: 'header_type_articles'},
  {value: 'Offers', label: 'header_type_offers'},
  {value: 'Categories', label: 'header_type_categories'},
];
/** The categories without a parent among the first this many */
const CATEGORIES_PAGE_SIZE = 100;

/** Home and About us: their label stays, and they have no type or category */
function isReadOnly(part: HeaderPart): boolean {
  return part.name === 'home' || part.name === 'about';
}

/**
 * The Header page of a billboard, at its address only: the five header parts the billboard's page shows. Staff tick
 * the parts it shows, rename Articles, Offers and Categories and give each a type and a category, and send the
 * billboard's header parts, without a notice. Leaving with changes not saved asks first.
 */
@Component({
  selector: 'app-billboard-header',
  templateUrl: './billboard-header.component.html',
  styleUrl: './billboard-header.component.scss',
  imports: [
    CardComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    CheckboxComponent,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    PromiseButtonDirective,
    BillboardsTranslationPipe,
  ],
  providers: [BillboardsTranslationPipe],
})
export class BillboardHeaderComponent implements OnInit {
  /** The tab was closed: a late answer sets no breadcrumb on the page opened since */
  private destroyed = false;
  private readonly route = inject(ActivatedRoute);
  private readonly billboards = inject(BillboardsService);
  private readonly categories = inject(CategoriesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  private readonly language = this.juicebox.getLanguage();

  protected readonly types = TYPES;
  /** The five rows' parts: the defaults, or the billboard's own part of the same name */
  private readonly parts = signal<HeaderPart[]>([...DEFAULT_PARTS]);
  /** The billboard's header parts, in their order: what is sent */
  private readonly kept = signal<HeaderPart[]>([]);
  protected readonly rows = computed<HeaderRow[]>(() => {
    const kept = this.kept();
    return this.parts().map((part, index) => ({
      index,
      name: part.name,
      label: part.label?.[this.language] ?? '',
      readOnly: isReadOnly(part),
      checkable: part.name !== 'home',
      checked: kept.some(keptPart => keptPart.name === part.name),
      type: typeof part.type === 'string' ? part.type : null,
      category: part.category ?? null,
    }));
  });
  protected readonly categoryOptions = signal<Choice[]>([]);
  /** "Save" is off while a kept part other than Home and About us is ticked without a type */
  protected readonly typeMissing = computed(() =>
    this.kept().some(part => !isReadOnly(part) && part.selected && !part.type));
  protected readonly saving = signal(false);

  /** Counts the changes made by hand, and the count the backend last accepted */
  private readonly changes = signal(0);
  private readonly savedChanges = signal(0);
  private billboard: Billboard | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    const id = billboardIdOf(this.route);
    const billboard = id ? readBillboard(await this.billboards.get(id, {}).catch(() => null)) : null;
    // Where it cannot be read: the five parts, none ticked, no categories and no breadcrumb
    if (!billboard || this.destroyed) return;
    this.billboard = billboard;

    const kept: HeaderPart[] = [...(billboard.attributes?.headerComponents ?? [])];
    if (!kept.some(part => part.name === 'home')) kept.push({...HOME_PART});

    await this.fetchCategories();

    // The billboard's parts the page lists count as ticked, and show in their rows (the last of a name, as the old)
    const marked = kept.map(part => DEFAULT_NAMES.has(part.name) ? {...part, selected: true} : part);
    const byName = new Map(marked.map(part => [part.name, part]));
    this.kept.set(marked);
    this.parts.set(DEFAULT_PARTS.map(part => byName.get(part.name) ?? part));

    if (this.destroyed) return;
    this.juicebox.navigationEvent(billboardCrumb(billboard, this.language, String(this.i18n.transform('billboards'))));
  }

  /** For the unsavedChangesGuard: a change made by hand since the last save the backend accepted */
  hasUnsavedChanges(): boolean {
    return this.changes() !== this.savedChanges();
  }

  protected setLabel(index: number, text: string): void {
    const part = this.parts()[index];
    this.update(index, {label: {...(part.label ?? {}), [this.language]: text}});
  }

  protected setType(index: number, type: string | null): void {
    this.update(index, {type});
  }

  protected setCategory(index: number, category: string | null): void {
    this.update(index, {category});
  }

  /** Ticking adds the row's part at the end of the billboard's parts; unticking takes the part of that name out */
  protected toggle(index: number): void {
    const part = this.parts()[index];
    const kept = this.kept();
    const at = kept.findIndex(keptPart => keptPart.name === part.name);
    if (at >= 0) {
      this.kept.set(kept.filter((_, keptIndex) => keptIndex !== at));
    } else {
      const ticked = {...part, selected: true};
      this.parts.update(parts => parts.map((row, rowIndex) => rowIndex === index ? ticked : row));
      this.kept.set([...kept, ticked]);
    }
    this.changes.update(count => count + 1);
  }

  /**
   * Sends the billboard's header parts. Accepted, no notice shows, nothing is read again and the page counts as
   * unchanged; refused or failed, the error shows and the changes still count as not saved.
   */
  async save(): Promise<void> {
    const billboard = this.billboard;
    // Nothing to send to where no billboard could be read
    if (!billboard || this.typeMissing() || this.saving()) return;
    const changes = this.changes();
    this.saving.set(true);
    try {
      const result = await this.billboards.updateBillboard(billboard._id, {'attributes.headerComponents': this.kept()})
        .catch(() => null);
      if (!result?.success) {
        this.juicebox.showToast('error', String(this.i18n.transform('error')), result?.error ? String(result.error) : undefined);
        return;
      }
      this.savedChanges.set(changes);
    } finally {
      this.saving.set(false);
    }
  }

  /** A row's part changed; where the billboard keeps that part, the kept one is the same */
  private update(index: number, change: Partial<HeaderPart>): void {
    const part = this.parts()[index];
    const changed: HeaderPart = {...part, ...change};
    this.parts.update(parts => parts.map((row, rowIndex) => rowIndex === index ? changed : row));
    this.kept.update(kept => kept.map(keptPart => keptPart === part ? changed : keptPart));
    this.changes.update(count => count + 1);
  }

  /** The categories without a parent among the first 100, read without a filter, each by its name */
  private async fetchCategories(): Promise<void> {
    const result = await this.categories.fetch([], 0, CATEGORIES_PAGE_SIZE, {filters: {}}).catch(() => null);
    if (!result?.success) return;
    this.categoryOptions.set((result.payload?.items ?? [])
      .filter(category => !category.parent_id)
      .map(category => ({id: category._id, name: String(this.autoLanguage.transform(category.name))})));
  }
}
