import {grossOf, vatValueOf} from '../../../articles/articles-shared';
import {ArticlePrice, VatRate} from '../../../articles/articles.types';
import {availableQuantity} from '../../../articles/listing/article-rows';
import {OfferArticle, StockAvailability} from './offer-articles.types';
import {textInLanguage} from '../../offers-shared';

/** The second "Availability": its numbers and how much of it is filled */
export interface AvailabilityBar {
  /** The numbers on the bar; none on an empty bar */
  text: string;
  /** The filled part, in percent */
  fill: number;
  /** A coupon's available quantity, in percent, over the filled part */
  overlay: number;
  /** For the bar's ARIA values */
  value: number;
  max: number;
}

/** The bar of an article without stocks, or whose availability is not read */
export const EMPTY_BAR: AvailabilityBar = {text: '', fill: 0, overlay: 0, value: 0, max: 0};

/** The types whose bar runs up to the availability's `total` */
const TOTAL_TYPES = ['product', 'package', 'calendar'];

/** The stock parameter that takes the asset of a ticket, voucher or coupon stock */
const STOCK_ASSET_PARAMS: Record<string, string> = {ticketstock: 'ticket', voucherstock: 'voucher', couponstock: 'coupon'};

/**
 * The first "Availability": for a ticket or a package with time slots, the free quantity of the first slot, at most
 * the available quantity; otherwise the available quantity; 0 where none is given and for an article without stocks
 */
export function availableToday(article: OfferArticle, availability: StockAvailability | null): number {
  return availableQuantity({_id: article._id, type: article.type ?? '', name: '', stocks: article.stocks}, availability) ?? 0;
}

/**
 * The bar: for a coupon "available / balance / total" over its total, the balance filled and the available quantity
 * over it; for a product, a package or a calendar the available quantity over the availability's total; for any other
 * the available quantity over the available plus the withdrawn. Empty where the availability is not read.
 */
export function availabilityBar(type: string | undefined, availability: StockAvailability | null): AvailabilityBar {
  if (!availability) return EMPTY_BAR;
  const quantity = availability.quantity;
  if (type === 'coupon') {
    const balance = availability.volume?.balance;
    const total = availability.volume?.total;
    return {
      // The available quantity only where there is any, as the old bar wrote it
      text: `${quantity ? `${round(quantity)} / ` : ''}${round(balance)} / ${total ?? ''}`,
      fill: percent(balance, total),
      overlay: percent(quantity, total),
      value: round(balance),
      max: Number(total) || 0,
    };
  }
  const max = TOTAL_TYPES.includes(type ?? '')
    ? availability.total
    : (quantity ?? 0) + (availability.withdrawn ?? 0);
  return {text: `${round(quantity)} / ${max ?? ''}`, fill: percent(quantity, max), overlay: 0, value: round(quantity), max: Number(max) || 0};
}

/**
 * "Price": the gross of the first price (its net times one plus the rate of its VAT key, to two decimals); nothing
 * where the key is no configured rate or the list is empty; 0 for an article without a price list
 */
export function priceCell(prices: ArticlePrice[] | undefined | null, rates: VatRate[]): number | '' {
  if (!prices) return 0;
  const first = prices[0];
  if (!first) return '';
  const rate = vatValueOf(rates, first.vat);
  return rate == null ? '' : grossOf(first.net, rate);
}

/** The listed articles in the order the offer keeps them; one it does not hold (yet) goes last, as the backend adds it */
export function inOfferOrder<T extends {_id: string}>(rows: T[], order: unknown[] | undefined | null): T[] {
  const places = new Map<string, number>();
  (order ?? []).forEach((id, index) => {
    if (!places.has(String(id))) places.set(String(id), index);
  });
  const place = (row: T) => places.get(String(row._id)) ?? Number.MAX_SAFE_INTEGER;
  return [...rows].sort((a, b) => place(a) - place(b));
}

/** The rows with one moved a place up (the first to the end) or down (the last to the top) */
export function moved<T>(rows: T[], index: number, direction: 'up' | 'down'): T[] {
  if (index < 0 || index >= rows.length) return rows;
  const next = [...rows];
  const [row] = next.splice(index, 1);
  if (direction === 'up') next.splice(index === 0 ? next.length : index - 1, 0, row);
  else next.splice(index === rows.length - 1 ? 0 : index + 1, 0, row);
  return next;
}

/**
 * The offer's `articles` after a move: the listed articles, in their new order, in the places the listed ones held
 * there; the others (the archived ones, while they are not listed) stay in theirs. A listed article the offer does
 * not hold goes last.
 */
export function storedOrder(offerArticles: unknown[] | undefined | null, listed: string[]): string[] {
  // How many places each listed id takes: an id listed twice takes two of the places it holds, no more
  const places = new Map<string, number>();
  for (const id of listed.map(String)) places.set(id, (places.get(id) ?? 0) + 1);
  const queue = [...listed];
  const stored = (offerArticles ?? []).map(entry => {
    const id = String(entry);
    const left = places.get(id) ?? 0;
    if (!left) return id;
    places.set(id, left - 1);
    return queue.shift() ?? id;
  });
  return [...stored, ...queue];
}

/** What copying an article sends to create it (`createArticle`) and then to change it (`update`) */
export interface ArticleCopy {
  create: Record<string, any>;
  update: Record<string, any>;
}

/**
 * A copy of a listed article: its name in the admin's language followed by "(1)", a slug of it, its type, its first
 * price, its first stock (a ticket, voucher or coupon stock with its asset as the parameter), its attributes as
 * listed with the worked-out `totalQuantity`; then what was sent, the short description and description in the
 * admin's language where it has them, and its `public`. The row is not changed.
 */
export function articleCopy(article: OfferArticle, language: string, slugify: (text: string) => string,
                            totalQuantity: number | null): ArticleCopy {
  const name = `${textInLanguage(article.title, language)}(1)`;
  const stock = article.stocks?.[0];
  const param = stock ? STOCK_ASSET_PARAMS[stock.strategy] : undefined;
  const create: Record<string, any> = {
    name,
    slug: slugify(name),
    type: article.type,
    price: article.price?.[0],
    stocks: stock ? {...stock, ...(param ? {params: {[param]: stock.attributes?.['asset']}} : {})} : undefined,
    attributes: {...(article.attributes ?? {}), ...(totalQuantity != null ? {totalQuantity} : {})},
  };
  const shortDescription = textInLanguage(article.shortDescription, language);
  const description = textInLanguage(article.description, language);
  const update: Record<string, any> = {
    ...create,
    ...(shortDescription ? {shortDescription} : {}),
    ...(description ? {description} : {}),
    public: article.public,
  };
  return {create, update};
}

/** As the old progress bar rounded its values */
function round(value: number | undefined | null): number {
  return Math.round(value || 0);
}

function percent(value: number | undefined | null, max: number | undefined | null): number {
  if (!max) return 0;
  return Math.min(100, Math.max(0, Math.round(((value || 0) * 100) / max)));
}
