import {grossOf, vatValueOf} from '../articles-shared';
import {Article, ArticleTexts, VatRate} from '../articles.types';
import {ListedOffer} from './article-offers.service';

/** What `juicecommerce:articles#getArticleAvailability` answers for a day */
export interface DayAvailability {
  quantity?: number;
  volume?: any;
}

/** A time slot of the availability */
interface Slot {
  quantity?: number;
  quantityInSlot?: number;
  volume?: Array<{start?: unknown; end?: unknown}>;
}

/** The old auto-language: a name in a language, with that language's code, or null where the article has no name */
export interface ListedName {
  /** The code of the name's language (`EN`), none for a name kept as one text */
  code: string | null;
  text: string;
  /** The name is kept per language, with no language in it */
  missing: boolean;
}

/**
 * An article's name as the listing shows it: in the admin's language after its code, else in its first language
 * after that language's code; a name kept as one text as it is.
 */
export function listedName(name: ArticleTexts | undefined | null, language: string): ListedName | null {
  if (!name) return null;
  if (typeof name !== 'object') return {code: null, text: String(name), missing: false};
  if (name[language]) return {code: codeOf(language), text: name[language], missing: false};
  const first = Object.keys(name)[0];
  if (!first) return {code: null, text: '', missing: true};
  return {code: codeOf(first), text: name[first] ?? '', missing: false};
}

/** A language code's short code: `en_GB` is `EN` */
function codeOf(language: string): string {
  return language.split('_')[0].toUpperCase();
}

/** A text in a language, where it is kept per language */
export function textIn(texts: ArticleTexts | undefined | null, language: string): string | undefined {
  return texts && typeof texts === 'object' ? texts[language] : undefined;
}

/** The quantity of the article's first stock; 0 without stocks, none for an article of type `asset` */
export function stockQuantity(article: Article): number | null {
  if (article.type === 'asset') return null;
  return article.stocks?.length ? article.stocks[0].quantity ?? null : 0;
}

/** The gross of the article's first price; none without a price or where its VAT key is no configured rate */
export function grossPrice(article: Article, rates: VatRate[]): number | null {
  const price = article.prices?.[0];
  if (!price) return null;
  const rate = vatValueOf(rates, price.vat);
  return rate == null ? null : grossOf(price.net, rate);
}

/** A slot's free quantity: the lower of its quantity and its quantity in slot, whichever it has; else 0 */
export function slotQuantity(slot: Slot | null | undefined): number {
  if (!slot) return 0;
  const hasQuantity = Object.prototype.hasOwnProperty.call(slot, 'quantity');
  const hasInSlot = Object.prototype.hasOwnProperty.call(slot, 'quantityInSlot');
  if (hasQuantity && hasInSlot) return (slot.quantity as number) < (slot.quantityInSlot as number) ? slot.quantity as number : slot.quantityInSlot as number;
  if (hasQuantity) return slot.quantity as number;
  if (hasInSlot) return slot.quantityInSlot as number;
  return 0;
}

/**
 * Today's availability of an article: for a ticket or a package with time slots, the free quantity of the first slot,
 * at most the available quantity; otherwise the available quantity, 0 where none is given. A package's slots are the
 * calendar of what is read. An article without stocks has none.
 */
export function availableQuantity(article: Article, availability: DayAvailability | null | undefined): number | null {
  if (!article.stocks?.length) return null;
  const quantity = availability?.quantity;
  let volume = availability?.volume;
  if (volume && article.type === 'package') volume = volume?.calendar;
  const slots: number[] = Array.isArray(volume)
    ? volume.filter((slot: Slot) => slot?.volume?.length && slot.volume[0].start && slot.volume[0].end).map(slotQuantity)
    : [];
  if ((article.type === 'ticket' || article.type === 'package') && slots.length) {
    return typeof quantity === 'number' && slots[0] > quantity ? quantity : slots[0];
  }
  return quantity || 0;
}

/** Whether the article is kept private for a missing translation (`privacyReason`) */
export function missesTranslation(article: Article): boolean {
  const reasons = article.attributes?.['privacyReason'];
  if (!reasons?.length) return false;
  return (Array.isArray(reasons) ? reasons : [reasons]).some(reason => /translation/i.test(String(reason)));
}

/** The offers that hold an article */
export function offersOf(article: Article, offers: ListedOffer[]): ListedOffer[] {
  return offers.filter(offer => (offer.articles ?? []).some(id => id == article._id));
}

/** An offer's name: English where the admin's language is English and it has one, else German, else its first */
export function offerName(offer: ListedOffer, language: string): string {
  const name = offer.name;
  if (!name) return '';
  if (typeof name !== 'object') return String(name);
  if (language === 'en_GB' && name['en_GB']) return name['en_GB'];
  return name['de_DE'] || (Object.values(name).find(Boolean) ?? '');
}

/** An offer's name in each of its languages */
export function offerNames(offer: ListedOffer): string[] {
  const name = offer.name;
  if (!name) return [];
  return typeof name === 'object' ? Object.values(name).filter(Boolean).map(String) : [String(name)];
}

/** What creating a copy sends (`createArticle`) and what the copy is changed to after (`update`) */
export interface ArticleCopy {
  create: Record<string, any>;
  update: Record<string, any>;
}

/** The stock parameter that takes the asset of a ticket, voucher or coupon stock */
const STOCK_ASSET_PARAMS: Record<string, string> = {ticketstock: 'ticket', voucherstock: 'voucher', couponstock: 'coupon'};

/**
 * A copy of a listed article, as the old listing made it: its name in the admin's language followed by "(1)", a slug
 * of it, its type, its attributes without the availability the listing worked out, its first price and its first
 * stock's strategy and quantity (with the asset of a ticket, voucher or coupon stock); then the row's categories,
 * schedule, media, archived state and descriptions in the admin's language, not public.
 */
export function articleCopy(article: Article, language: string, slugify: (text: string) => string): ArticleCopy {
  const name = `${textIn(article.name, language) ?? (typeof article.name === 'string' ? article.name : '')}(1)`;
  const {totalQuantity: _worked, ...attributes} = article.attributes ?? {};
  const create: Record<string, any> = {
    name,
    slug: slugify(name),
    type: article.type,
    attributes,
    price: article.prices?.[0],
  };
  const stock = article.stocks?.[0];
  if (stock) {
    create['stocks'] = {strategy: stock.strategy, quantity: stock.quantity};
    const param = STOCK_ASSET_PARAMS[stock.strategy];
    if (param) create['stocks'].params = {[param]: stock.attributes?.['asset']};
  }
  const update: Record<string, any> = {
    name,
    slug: create['slug'],
    attributes,
    categories: article.categories,
    schedule: article.schedule,
    media: article.media,
    archived: article.archived,
    public: false,
  };
  const shortDescription = textIn(article.shortDescription, language);
  if (shortDescription) update['shortDescription'] = shortDescription;
  const description = textIn(article.description, language);
  if (description) update['description'] = description;
  return {create, update};
}
