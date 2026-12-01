import {SortState} from '../../../../../ui-components';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {Article, ArticleTexts} from '../../articles.types';
import {ArticleProperty} from '../../articles.types';

/** One row of the tab: the name and value in the admin's language */
export interface CharacteristicRow {
  ref?: string;
  name?: string;
  value?: string | string[];
  unit: string;
}

/** What is typed in the column filters */
export interface CharacteristicFilter {
  ref: string;
  name: string;
  value: string;
}

/**
 * Every element of every property of the article, in that order. A text kept per language shows the language, else
 * the first language with a text after its code in brackets ("[DE]rot"); a list value shows each of its texts so.
 */
export function characteristicRowsOf(article: Article, language: string, autoLanguage: AutoLanguagePipe): CharacteristicRow[] {
  const inLanguage = (text: ArticleTexts | undefined) =>
    typeof text === 'object' ? String(autoLanguage.transform(text, language)) : text;
  const properties: ArticleProperty[] = article['properties'] ?? [];
  return properties.flatMap(property => (property.elements ?? []).map(element => ({
    ref: element.ref,
    name: inLanguage(element.name),
    value: Array.isArray(element.value)
      ? element.value.map(text => String(autoLanguage.transform(text, language)))
      : inLanguage(element.value),
    unit: element.unit ?? '',
  })));
}

/**
 * The rows whose reference, name and value contain what is typed in their filter, trimmed and in any case; a list value
 * matches where one of its texts does.
 */
export function filterCharacteristics(rows: CharacteristicRow[], filter: CharacteristicFilter): CharacteristicRow[] {
  const ref = filter.ref.trim().toLowerCase();
  const name = filter.name.trim().toLowerCase();
  const value = filter.value.trim().toLowerCase();
  return rows.filter(row => contains(row.ref, ref) && contains(row.name, name)
    && (Array.isArray(row.value) ? !value || row.value.some(text => contains(text, value)) : contains(row.value, value)));
}

/** All rows sorted by a column, comparing the texts as they are */
export function sortCharacteristics(rows: CharacteristicRow[], sort: SortState): CharacteristicRow[] {
  const prop = sort.prop as keyof CharacteristicRow;
  const direction = sort.dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    // As the old tab compared them: a list compares as its texts joined by commas
    const first = a[prop] as string;
    const second = b[prop] as string;
    return first < second ? -direction : first > second ? direction : 0;
  });
}

function contains(text: string | undefined, term: string): boolean {
  return !term || String(text ?? '').toLowerCase().includes(term);
}
