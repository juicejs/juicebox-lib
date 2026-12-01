import {formatDate} from '@angular/common';
import {AssetTexts, LedgerAsset} from './asset-selector.types';

/** One content property as the asset dialog lists it: its label and its value, or a tick or a cross for a yes/no */
export interface AssetContentItem {
  key: string;
  label: string;
  /** The label's language code (`EN`), shown before it in brackets as the old dialog did; null for a plain text */
  labelCode: string | null;
  text: string;
  /** A yes/no property's value */
  flag: boolean | null;
}

const DATE_FORMAT = 'dd.MM.yy HH:mm';

/** A text in the admin's language, else the first one kept, as the old translate pipe read a text object */
export function textIn(texts: AssetTexts | null | undefined, language: string): string {
  if (texts == null) return '';
  if (typeof texts !== 'object') return String(texts);
  return texts[language] ?? Object.values(texts)[0] ?? '';
}

/** An asset's title: its own, else its content title, in the admin's language */
export function assetTitle(asset: LedgerAsset | null | undefined, language: string): string {
  if (!asset) return '';
  if (asset.title) return textIn(asset.title, language);
  return textIn(asset.content?.['title']?.value, language);
}

/**
 * The old asset-content's lines: every content property but the title, the description, images and booking
 * references, where it has a value; its label, else its key, and its value by its type.
 */
export function assetContentItems(asset: LedgerAsset | null | undefined, language: string): AssetContentItem[] {
  const items: AssetContentItem[] = [];
  for (const [key, property] of Object.entries(asset?.content ?? {})) {
    if (!property || key === 'title' || key === 'description') continue;
    if (property.type === 'image' || property.type === 'reference:booking') continue;
    const type = (key === 'start' || key === 'end') && (!property.type || property.type === 'datetime') ? 'date' : property.type;
    if (!hasValueToShow(type, property.value)) continue;
    const label = labelIn(property.label || key, language);
    items.push({
      key,
      label: label.text,
      labelCode: label.code,
      text: valueText(key, type, property.value, language),
      flag: type === 'boolean' ? !!property.value : null,
    });
  }
  return items;
}

/**
 * A label as the old auto-language showed it: the text in the admin's language, else in the first language kept,
 * with that language's code; a plain text without a code; "Missing name translation" for an empty one.
 */
function labelIn(label: AssetTexts, language: string): {text: string; code: string | null} {
  if (typeof label !== 'object') return {text: String(label), code: null};
  if (label[language]) return {text: label[language], code: codeOf(language)};
  const first = Object.keys(label)[0];
  if (!first) return {text: 'Missing name translation', code: null};
  return {text: label[first], code: codeOf(first)};
}

/** A language's short code: `en_GB` is `EN` */
function codeOf(language: string): string {
  return language.split('_')[0].toUpperCase();
}

function hasValueToShow(type: string | undefined, value: unknown): boolean {
  if (type === 'dateperiod') {
    const period = value as {from?: unknown; to?: unknown} | null;
    return !!(period?.from && period?.to);
  }
  if (!value && value !== false && value !== 0 && value !== '') return false;
  if (typeof value === 'object') return Object.keys(value as object).length > 0;
  return ['string', 'number', 'boolean'].includes(typeof value);
}

function valueText(key: string, type: string | undefined, value: any, language: string): string {
  const parts: string[] = [];
  switch (type) {
    case 'text': parts.push(contentText(value, language).slice(0, 20)); break;
    case 'number': parts.push(contentText(value, language)); break;
    case 'address': parts.push(String(value)); break;
    case 'slot': parts.push((value?.rules ?? []).join(' ')); break;
    case 'dateperiod': parts.push(`${value.from} - ${value.to}`); break;
    case 'daterange': parts.push(`${dateText(value?.from)} - ${dateText(value?.to)}`); break;
    case 'multidaterange':
      if (Array.isArray(value) && value.length) parts.push(`${dateText(value[0].from)} - ${dateText(value[value.length - 1].to)}`);
      break;
    case 'date': parts.push(dateText(value)); break;
  }
  if (key === 'personalisation') parts.push(`${value?.firstname ?? ''} ${value?.lastname ?? ''}`.trim());
  if (key === 'number') parts.push(String(value));
  return parts.filter(Boolean).join(' ');
}

/** A text property's value: the admin's language, else the first text kept */
function contentText(value: unknown, language: string): string {
  if (value && typeof value === 'object') {
    const texts = value as Record<string, unknown>;
    if (texts[language]) return String(texts[language]);
    const first = texts[Object.keys(texts)[0]];
    return typeof first === 'string' ? first : '';
  }
  return value == null ? '' : String(value);
}

/** A date as the old list showed it; a `{year, month, day}` is that day */
function dateText(value: unknown): string {
  if (value == null || value === '') return '';
  const struct = value as {year?: number; month?: number; day?: number};
  const date = struct.year ? new Date(struct.year, (struct.month ?? 1) - 1, struct.day ?? 1) : new Date(value as string);
  if (isNaN(date.getTime())) return '';
  return formatDate(date, DATE_FORMAT, 'en-US');
}
