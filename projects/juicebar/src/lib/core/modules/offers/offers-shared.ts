import {ActivatedRoute} from '@angular/router';
import {ConfigurationService} from '../../shared/services/configuration.service';

/** The module's address: the listing, and where the breadcrumb leads back */
export const OFFERS_URL = '/main/offers';

/** The opened offer's id, from a tab's parent route */
export function offerIdOf(route: ActivatedRoute): string | null {
  return route.parent?.snapshot.paramMap.get('id') ?? null;
}

/** Whether the project has AMG's `amgshop` configuration, which switches AMG's parts on */
export async function hasAmgShop(configuration: ConfigurationService): Promise<boolean> {
  const result = await configuration.getByKey('amgshop');
  return !!result?.success;
}

/** A text kept per language: the admin's language, else the first language kept; a plain text as it is */
export function textIn(texts: Record<string, string> | string | null | undefined, language: string): string {
  if (texts == null) return '';
  if (typeof texts !== 'object') return String(texts);
  return texts[language] ?? Object.values(texts)[0] ?? '';
}

/** A text kept per language in exactly that language; '' where it has none, or for a plain text */
export function textInLanguage(texts: unknown, language: string): string {
  return texts && typeof texts === 'object' ? (texts as Record<string, string>)[language] ?? '' : '';
}

/** A name in its first language; a plain name as it is */
export function firstLanguageText(name: unknown): string {
  if (name && typeof name === 'object') return String(Object.values(name)[0] ?? '');
  return name == null ? '' : String(name);
}
