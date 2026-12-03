import {formatDate} from '@angular/common';
import {Offer} from '../offers.types';

/** An offer's name as the listing shows it: its language's code (`EN`) and its text */
export interface ListedName {
  code: string | null;
  text: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** A language code as the old auto-language showed it: `en_GB` is `EN` */
function codeOf(language: string): string {
  return language.split('_')[0].toUpperCase();
}

/**
 * The name in the admin's language, else in its first language, each with its language's code; a plain text as it
 * stands. `null` where there is no text to show, for "Missing name translation".
 */
export function listedName(name: unknown, language: string): ListedName | null {
  if (typeof name === 'string') return name ? {code: null, text: name} : null;
  if (typeof name === 'number') return {code: null, text: String(name)};
  if (!isRecord(name)) return null;
  if (name[language]) return {code: codeOf(language), text: String(name[language])};
  const first = Object.keys(name)[0];
  return first ? {code: codeOf(first), text: String(name[first] ?? '')} : null;
}

/**
 * The offer's city: a city kept per language in the admin's language, a city kept as text as it stands, of a location
 * kept as a list its first entry. Empty where there is none, for "Web".
 */
export function offerCity(location: unknown, language: string): string {
  const place = Array.isArray(location) ? location[0] : location;
  const city = isRecord(place) ? place['city'] : undefined;
  if (isRecord(city)) return city[language] ? String(city[language]) : '';
  return typeof city === 'string' ? city : '';
}

/** A date as day, month and year (`01.12.2026`), as the old `dateonly` pipe; nothing for no date */
export function dateOnly(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  try {
    return formatDate(value as string | Date, 'dd.MM.y', 'en-US');
  } catch {
    return '';
  }
}

/**
 * What the listing's copy sends: a copy of the offer as the listing read it (the row itself stays as it is), its name
 * in the admin's language followed by "(1)", or where it has none there its name in its first language, and a slug in
 * that language made from the new name
 */
export function offerCopy(offer: Offer, language: string, slugify: (text: string) => string): Offer {
  const copy: Offer = JSON.parse(JSON.stringify(offer));
  const names: Record<string, unknown> = isRecord(copy.name) ? copy.name : copy.name ? {[language]: String(copy.name)} : {};
  const nameLanguage = names[language] ? language : Object.keys(names)[0] ?? language;
  const name = `${names[nameLanguage] ?? ''}(1)`;
  copy.name = {...names, [nameLanguage]: name} as Record<string, string>;
  const slugs = isRecord(copy.slug) ? copy.slug : {};
  copy.slug = {...slugs, [nameLanguage]: slugify(name)} as Record<string, string>;
  return copy;
}
