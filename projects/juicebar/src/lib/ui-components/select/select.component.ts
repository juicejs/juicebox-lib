import {
  Component, ChangeDetectionStrategy, ViewEncapsulation, input, output, model, signal,
  contentChildren, contentChild, computed, ElementRef, inject, AfterContentInit, OnDestroy,
  forwardRef, linkedSignal, DOCUMENT, afterRenderEffect, viewChild, Directive, TemplateRef
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { OverlayModule } from '@angular/cdk/overlay';
import { FormsModule, NG_VALUE_ACCESSOR, ControlValueAccessor } from '@angular/forms';
import { FormFieldComponent } from '../form-field/form-field.component';
import { DISABLEABLE, Disableable } from '../disableable';

let nextSelectId = 0;

@Component({
  selector: 'app-option',
  template: '<ng-content></ng-content>',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  host: {
    'class': 'app-option',
    '[class.app-option-selected]': 'selected()',
    '[class.app-option-disabled]': 'disabled()',
    '[attr.aria-disabled]': 'disabled()',
  }
})
export class OptionComponent {
  value = input.required<any>();
  disabled = input<boolean>(false);
  selected = model<boolean>(false);
  /** What the select shows for the option once chosen, where it differs from the option's text (ng-select's label template) */
  selectedLabel = input<string>();

  readonly el = inject(ElementRef<HTMLElement>);

  getLabel(): string {
    return this.el.nativeElement.textContent?.trim() ?? '';
  }

  /** The option's label as the select shows it once chosen */
  getSelectedLabel(): string {
    return this.selectedLabel() || this.getLabel();
  }
}

/**
 * A project's own content above a select's options, as ng-select's header template was:
 * `<ng-template appSelectHeader>…</ng-template>` inside the `app-select`. Two buttons that look like the
 * select's own "Select all" / "Clear all" use the classes `app-select-multi-actions` and `app-select-action-btn`.
 */
@Directive({ selector: 'ng-template[appSelectHeader]' })
export class SelectHeaderDirective {
  readonly template = inject(TemplateRef);
}

@Component({
  selector: 'app-select',
  templateUrl: './select.component.html',
  styleUrls: ['./select.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [OverlayModule, FormsModule, NgTemplateOutlet],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectComponent),
      multi: true,
    },
    { provide: DISABLEABLE, useExisting: forwardRef(() => SelectComponent) },
  ]
})
export class SelectComponent implements AfterContentInit, OnDestroy, ControlValueAccessor, Disableable {
  value = model<any>(null);
  disabled = input<boolean>(false);
  placeholder = input<string>('Select an option');
  searchable = input<boolean>(false);
  searchPlaceholder = input<string>('Search...');
  multiple = input<boolean>(false);
  /** The typed search only goes out through `searchChange`; the options are not filtered here (a server search) */
  externalSearch = input<boolean>(false);
  /** Shows a × that empties a single selection, like ng-select's clear button */
  clearable = input<boolean>(false);
  /**
   * With `multiple`, the chosen options leave the list (they show as chips only), as ng-select's `hideSelected` did.
   * Off by default.
   */
  hideSelected = input<boolean>(false);
  clearLabel = input<string>('Clear');
  /** "Select all" and "Clear all" above a multiple select's options; `false` leaves them out (ng-select had none) */
  bulkActions = input<boolean>(true);
  /** The project's own content above the options (`<ng-template appSelectHeader>`) */
  protected readonly header = contentChild(SelectHeaderDirective);

  selectionChange = output<{ value: any }>();
  /** The text typed in the search field ('' when it is cleared) */
  searchChange = output<string>();
  /**
   * The end of the options list is in view, e.g. to load the next page (ng-select's scrollToEnd).
   * Also when the options don't fill the panel, since a list that can't scroll never reaches its end otherwise.
   */
  scrolledToEnd = output<void>();
  /** The panel opened, by mouse or keyboard (ng-select's `(open)`) */
  opened = output<void>();

  /** The trigger button gets the form field's control id, so the field's app-label labels it */
  protected readonly triggerId = inject(FormFieldComponent, { optional: true })?.controlId;
  /** ids for the listbox and its options (aria-controls, aria-activedescendant) */
  protected readonly panelId = `app-select-${nextSelectId++}`;
  protected readonly optionIdPrefix = `${this.panelId}-option-`;

  /** Disabled by the `disabled` input, the form control (`control.disable()`) or a permission directive */
  private readonly formDisabled = signal(false);
  private readonly externallyDisabled = signal(false);
  protected readonly isDisabled = computed(() => this.disabled() || this.formDisabled() || this.externallyDisabled());

  isOpen = signal(false);
  /** The list is at least as wide as the field, as ng-select's was (wider where its options need it) */
  protected readonly panelMinWidth = signal(0);
  searchQuery = signal('');
  private storedLabel = signal<string>('');

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly triggerButton = viewChild<ElementRef<HTMLButtonElement>>('triggerButton');
  /** The options list; only there while the panel is open */
  private readonly optionsList = viewChild<ElementRef<HTMLElement>>('optionsList');
  private readonly document = inject(DOCUMENT);

  private options = contentChildren(OptionComponent);

  private onChange: (v: any) => void = () => {};
  private onTouched: () => void = () => {};

  protected readonly displayValue = computed(() => {
    if (this.multiple()) return '';
    const val = this.value();
    if (val === null || val === undefined) return '';
    const opts = this.options();
    const match = opts.find(o => this.equals(o.value(), val));
    if (match) {
      const label = match.getSelectedLabel();
      if (label) return label;
    }
    return this.storedLabel();
  });

  protected readonly selectedValue = computed(() => this.value());

  /** The × that empties the choice: one value, or all chosen ones of a multiple select, as ng-select's clear did */
  protected readonly showClear = computed(() => {
    if (!this.clearable() || this.isDisabled()) return false;
    if (this.multiple()) return this.selectedArray().length > 0;
    const val = this.value();
    return val !== null && val !== undefined && val !== '';
  });

  protected readonly selectedArray = computed<any[]>(() => {
    if (!this.multiple()) return [];
    const val = this.value();
    return Array.isArray(val) ? val : [];
  });

  protected readonly selectedCount = computed(() => this.selectedArray().length);

  /**
   * Labels of the values picked in the panel. A server search (`externalSearch`) replaces the options, and the
   * picked values keep their labels, as they did with ng-select.
   */
  private readonly pickedLabels = signal<ReadonlyArray<{ value: any; label: string }>>([]);

  /** The chosen values with their labels, each a chip with its × (as ng-select's multiple select) */
  protected readonly selectedChips = computed(() => {
    const opts = this.options();
    const picked = this.pickedLabels();
    return this.selectedArray().map(value => {
      const match = opts.find(o => this.equals(o.value(), value));
      const label = match ? match.getSelectedLabel() : (picked.find(p => this.equals(p.value, value))?.label ?? '');
      return { value, label };
    }).filter(chip => chip.label);
  });


  protected readonly totalCount = computed(() => this.options().length);

  protected readonly filteredOptions = computed(() => {
    const query = this.searchQuery().toLowerCase();
    const hidden = this.multiple() && this.hideSelected() ? this.selectedArray() : [];
    const shown = hidden.length ? this.options().filter(o => !hidden.some(v => this.equals(v, o.value()))) : this.options();
    if (!query || this.externalSearch()) return shown;
    return shown.filter(o =>
      o.getLabel().toLowerCase().includes(query)
    );
  });

  /**
   * The highlighted option, as in ng-select: moved with the arrow keys or the mouse, chosen with Enter.
   * A new search highlights the first result; options added below the others (the next page) leave it in place.
   */
  protected readonly activeIndex = linkedSignal<readonly OptionComponent[], number>({
    source: this.filteredOptions,
    computation: (options, previous) => {
      if (!previous) return 0;
      const before = previous.source;
      const added = options.length > before.length && before.every((option, i) => options[i] === option);
      return added ? previous.value : 0;
    },
  });
  protected readonly activeOptionId = computed(() =>
    this.isOpen() && this.filteredOptions()[this.activeIndex()] ? this.optionId(this.activeIndex()) : null,
  );

  /** Letters typed in a row, to pick an option by its label (type-ahead) */
  private typedKeys = '';
  private typedKeysTimer?: ReturnType<typeof setTimeout>;

  /** The filtered options with whether each is selected, for the panel */
  protected readonly renderedOptions = computed(() =>
    this.filteredOptions().map(option => ({ option, selected: this.isSelected(option) })),
  );

  protected readonly allFilteredSelected = computed(() => {
    const filtered = this.filteredOptions();
    if (!filtered.length) return false;
    const sel = this.selectedArray();
    return filtered.every(o => sel.some(v => this.equals(v, o.value())));
  });

  constructor() {
    // Options that don't fill the panel can't be scrolled, so their end is reported once they are shown
    afterRenderEffect(() => {
      this.filteredOptions();
      const list = this.optionsList()?.nativeElement;
      if (list) this.emitIfAtEnd(list);
    });
  }

  ngAfterContentInit() {}
  ngOnDestroy() {}

  toggle() {
    if (!this.isDisabled()) {
      if (this.isOpen()) {
        this.close();
      } else {
        this.open();
      }
    }
  }

  open() {
    if (this.isDisabled() || this.isOpen()) return;
    const field = this.triggerButton()?.nativeElement.closest('.app-select') ?? this.triggerButton()?.nativeElement;
    this.panelMinWidth.set(field?.getBoundingClientRect().width ?? 0);
    this.isOpen.set(true);
    this.setSearchQuery('');
    this.activateSelectedOrFirst();
    setTimeout(() => this.searchInput()?.nativeElement.focus(), 50);
    this.opened.emit();
  }

  protected setSearchQuery(query: string) {
    if (query === this.searchQuery()) return;
    this.searchQuery.set(query);
    this.searchChange.emit(query);
  }

  protected onOptionsScroll(event: Event) {
    this.emitIfAtEnd(event.target as HTMLElement);
  }

  private emitIfAtEnd(list: HTMLElement) {
    if (list.scrollTop + list.clientHeight >= list.scrollHeight - 24) this.scrolledToEnd.emit();
  }

  /** `restoreFocus` returns focus to the trigger, e.g. after Escape or a choice made with the keyboard */
  close(restoreFocus = false) {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.setSearchQuery('');
    this.onTouched();
    if (restoreFocus) this.triggerButton()?.nativeElement.focus();
  }

  /** Keys on the trigger and in the search field, as ng-select handled them */
  protected onKeydown(event: KeyboardEvent) {
    if (this.isDisabled()) return;
    const inSearch = event.target === this.searchInput()?.nativeElement;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!this.isOpen()) {
          this.open();
        } else {
          this.moveActive(event.key === 'ArrowDown' ? 1 : -1);
        }
        return;
      case 'Home':
      case 'End':
        if (!this.isOpen() || inSearch) return;
        event.preventDefault();
        this.setActive(event.key === 'Home' ? this.firstEnabled(0, 1) : this.firstEnabled(this.filteredOptions().length - 1, -1));
        return;
      case 'Enter':
        event.preventDefault();
        if (!this.isOpen()) {
          this.open();
          return;
        }
        this.chooseActive();
        return;
      case ' ':
        if (inSearch) return;
        event.preventDefault();
        this.open();
        return;
      case 'Escape':
        if (!this.isOpen()) return;
        event.preventDefault();
        this.close(true);
        return;
      case 'Tab':
        if (!this.isOpen()) return;
        // The panel is not in the page's tab order: close it and continue from the trigger
        if (inSearch) {
          event.preventDefault();
          this.close(true);
        } else {
          this.close();
        }
        return;
    }
    if (!inSearch && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      this.typeAhead(event.key);
    }
  }

  protected onTriggerBlur() {
    if (!this.isOpen()) this.onTouched();
  }

  private optionId(index: number): string {
    return this.optionIdPrefix + index;
  }

  protected setActive(index: number) {
    if (index < 0) return;
    this.activeIndex.set(index);
    // Keep the highlighted option in view once the panel has rendered it
    setTimeout(() => this.document.getElementById(this.optionId(index))?.scrollIntoView({ block: 'nearest' }));
  }

  private activateSelectedOrFirst() {
    const options = this.filteredOptions();
    const selected = options.findIndex(o => this.isSelected(o));
    this.setActive(selected >= 0 ? selected : this.firstEnabled(0, 1));
  }

  private moveActive(step: 1 | -1) {
    const options = this.filteredOptions();
    if (!options.length) return;
    let index = this.activeIndex();
    for (let i = 0; i < options.length; i++) {
      index = (index + step + options.length) % options.length;
      if (!options[index].disabled()) break;
    }
    this.setActive(index);
  }

  private firstEnabled(from: number, step: 1 | -1): number {
    const options = this.filteredOptions();
    for (let i = from; i >= 0 && i < options.length; i += step) {
      if (!options[i].disabled()) return i;
    }
    return -1;
  }

  private chooseActive() {
    const option = this.filteredOptions()[this.activeIndex()];
    if (!option) return;
    this.select(option);
  }

  /** As in ng-select: on a closed select the typed label is chosen, on an open one it is highlighted */
  private typeAhead(key: string) {
    clearTimeout(this.typedKeysTimer);
    this.typedKeys += key.toLocaleLowerCase();
    this.typedKeysTimer = setTimeout(() => (this.typedKeys = ''), 500);
    const options = this.filteredOptions();
    const index = options.findIndex(o => !o.disabled() && o.getLabel().toLocaleLowerCase().startsWith(this.typedKeys));
    if (index < 0) return;
    if (this.isOpen() || this.multiple()) {
      if (!this.isOpen()) this.open();
      this.setActive(index);
    } else {
      this.select(options[index]);
    }
  }

  select(option: OptionComponent) {
    if (option.disabled()) return;

    if (this.multiple()) {
      const current = this.selectedArray();
      const exists = current.some(v => this.equals(v, option.value()));
      const next = exists
        ? current.filter(v => !this.equals(v, option.value()))
        : [...current, option.value()];
      if (!exists) this.rememberLabels([option]);
      this.value.set(next);
      this.onChange(next);
      this.selectionChange.emit({ value: next });
    } else {
      this.storedLabel.set(option.getSelectedLabel());
      this.value.set(option.value());
      this.onChange(option.value());
      this.selectionChange.emit({ value: option.value() });
      // Focus stays on the select, as it did with ng-select (the search field closes with the panel)
      this.close(true);
    }
  }

  /**
   * Takes one chosen value out, from its chip's ×, as ng-select's multiple select did; the panel neither opens nor
   * closes. Keyboard users deselect it in the panel.
   */
  removeValue(event: Event, value: unknown) {
    event.stopPropagation();
    if (this.isDisabled()) return;
    const next = this.selectedArray().filter(v => !this.equals(v, value));
    this.value.set(next);
    this.onChange(next);
    this.onTouched();
    this.selectionChange.emit({ value: next });
  }

  /** Empties the selection, as with ng-select's clear button: null, or no value at all for a multiple select */
  clear() {
    const empty = this.multiple() ? [] : null;
    this.storedLabel.set('');
    this.value.set(empty);
    this.onChange(empty);
    this.onTouched();
    this.selectionChange.emit({ value: empty });
    this.close();
    // The × goes away once the value is empty, so focus moves to the select itself
    this.triggerButton()?.nativeElement.focus();
  }

  isSelected(option: OptionComponent): boolean {
    if (this.multiple()) {
      return this.selectedArray().some(v => this.equals(v, option.value()));
    }
    return this.equals(this.value(), option.value());
  }

  selectAll() {
    const next = this.filteredOptions()
      .filter(o => !o.disabled())
      .map(o => o.value());
    // merge with any already-selected options outside the filtered set
    const outside = this.selectedArray().filter(
      v => !this.filteredOptions().some(o => this.equals(o.value(), v))
    );
    const merged = [...outside, ...next];
    this.rememberLabels(this.filteredOptions().filter(o => !o.disabled()));
    this.value.set(merged);
    this.onChange(merged);
    this.selectionChange.emit({ value: merged });
  }

  clearAll() {
    // only clear options visible in current filter, keep others
    const outside = this.selectedArray().filter(
      v => !this.filteredOptions().some(o => this.equals(o.value(), v))
    );
    this.value.set(outside);
    this.onChange(outside);
    this.selectionChange.emit({ value: outside });
  }

  private rememberLabels(options: readonly OptionComponent[]) {
    const added = options.map(option => ({ value: option.value(), label: option.getSelectedLabel() }));
    this.pickedLabels.update(known => [
      ...known.filter(entry => !added.some(item => this.equals(item.value, entry.value))),
      ...added,
    ]);
  }

  protected equals(a: any, b: any): boolean {
    if (a === b) return true;
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      if (a._id !== undefined) return a._id === b._id;
      if (a.id !== undefined) return a.id === b.id;
    }
    return false;
  }

  // ControlValueAccessor
  writeValue(val: any): void {
    this.value.set(val);
  }

  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled);
    if (isDisabled) this.close();
  }

  setExternallyDisabled(disabled: boolean): void {
    this.externallyDisabled.set(disabled);
    if (disabled) this.close();
  }

  registerOnChange(fn: (v: any) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
}
