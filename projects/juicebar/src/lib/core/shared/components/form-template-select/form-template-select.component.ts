import {Component, computed, effect, inject, input, signal, untracked} from '@angular/core';
import {FormFieldComponent, LabelComponent, OptionComponent, SelectComponent} from '../../../../ui-components';
import {SharedTranslationPipe} from '../../i18n/shared-translation.pipe';
import {JuiceboxService} from '../../services/Juicebox.service';
import {Result} from '../../types/Result';

/** One form template, as the backend answers it */
export interface FormTemplate {
  _id: string;
  key: string;
  template: string;
}

/** A template as the choice offers it: its better name and its text */
interface NamedTemplate {
  name: string;
  template: string;
}

/** The template types a key names (`formServices_en`, `formGeneral_en`) and what staff read for them */
const TEMPLATE_TYPE_NAMES: Record<string, string> = {
  services: 'Form Detailed',
  general: 'Form Simple',
};

/**
 * A template's better name: "Form Detailed - EN" for a key containing "services" (in any case), "Form Simple - EN"
 * for one containing "general", the key itself otherwise; the language is the key's part after its last "_".
 */
export function templateName(key: string): string {
  const language = (key.split('_').pop() ?? '').toUpperCase();
  for (const [type, name] of Object.entries(TEMPLATE_TYPE_NAMES)) {
    if (key.toLowerCase().includes(type)) return name + ' - ' + language;
  }
  return key;
}

/**
 * The old forms module's `app-form-template-select`: the form templates of a language, read with the function given,
 * sorted by key and named as `templateName` says, the first one chosen, and the chosen one's text in a read-only box
 * under the choice, to be copied. Nothing shows without templates; an error reading them shows as a notice.
 */
@Component({
  selector: 'app-form-template-select',
  templateUrl: './form-template-select.component.html',
  styleUrl: './form-template-select.component.scss',
  imports: [FormFieldComponent, LabelComponent, SelectComponent, OptionComponent, SharedTranslationPipe],
  providers: [SharedTranslationPipe],
})
export class FormTemplateSelectComponent {
  private readonly juicebox = inject(JuiceboxService);

  /**
   * Language or locale code (e.g. 'en', 'en_GB'); a locale is taken by its first two characters. Without one, the
   * admin's language.
   */
  readonly language = input<string | null | undefined>(undefined);
  readonly fetchTemplatesFn = input.required<(language: string) => Promise<Result<FormTemplate[]>>>();

  protected readonly templates = signal<NamedTemplate[]>([]);
  /** The chosen template's place in the list */
  protected readonly selected = signal(0);
  protected readonly selectedTemplate = computed(() => this.templates()[this.selected()]);
  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;

  /** The admin's language, read once (it is not a signal) */
  private readonly adminLanguage = this.juicebox.getLanguage();
  /** The two-letter code the templates are read for */
  private readonly languageCode = computed(() => {
    const value = this.language();
    return value ? value.slice(0, 2).toLowerCase() : this.adminLanguage.slice(0, 2);
  });

  constructor() {
    // Read again for another language or another function
    effect(() => {
      const language = this.languageCode();
      const fetchTemplates = this.fetchTemplatesFn();
      untracked(() => void this.fetchTemplates(fetchTemplates, language));
    });
  }

  protected choose(index: number | null): void {
    if (index !== null) this.selected.set(index);
  }

  private async fetchTemplates(fetchTemplates: (language: string) => Promise<Result<FormTemplate[]>>, language: string): Promise<void> {
    const request = ++this.request;
    const result = await fetchTemplates(language);
    if (request !== this.request) return;
    if (!result?.success) {
      this.juicebox.showToast('error', `Error fetching form templates, ${result?.error}`);
      return;
    }
    const templates = [...(result.payload ?? [])]
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(template => ({name: templateName(template.key), template: template.template}));
    this.templates.set(templates);
    this.selected.set(0);
  }
}
