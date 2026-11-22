import {Article, AssetChoice} from '../commerce.types';

/** The article as the add-item dialog holds it: with the quantity chosen, the persons times it and a voucher's price */
export interface ChosenArticle extends Article {
  selectedAmount?: number;
  totalAmount?: number;
  /** The day chosen in the calendar ticket, which the slot rule's start-day check compares with today */
  startDate?: {year: number; month: number; day: number};
  price?: {net?: number; vat?: number};
}

/**
 * Whether the article can be added as chosen, as the old dialog's `canAddToCart` decided: its availability period has
 * begun and not ended; it is not sold out; its stock, the chosen slot's free quantity and the persons times the
 * quantity are not short; a voucher's price is within its bounds; the slot rule allows today; and as many seats are
 * selected as the quantity. `now` is the time it is checked at.
 */
export function canAddToCart(article: ChosenArticle | null, choice: AssetChoice | null, now = new Date()): boolean {
  if (!article) return false;

  const range = article.availability?.range;
  if (range) {
    if (range.from && now < new Date(range.from)) return false;
    if (range.till && new Date(range.till) < now) return false;
  }

  if (article.attributes?.sold_out) return false;

  const amount = article.selectedAmount ?? 0;
  // A stock without a quantity holds nothing back, as the old comparison with an undefined quantity did not
  const stock = article.stocks?.[0]?.quantity;
  if (stock !== undefined && stock < amount) return false;
  if (choice?.slotQuantity !== undefined && (choice.slotQuantity < amount || choice.slotQuantity < (article.totalAmount ?? 0))) return false;

  if (choice?.min_price && choice?.max_price) {
    if (!choice.price) return false;
    if (choice.price > choice.max_price || choice.price < choice.min_price) return false;
  }

  const ruleValue = article.attributes?.assetRules?.value;
  if (ruleValue) {
    const weekday = now.getDay() === 0 ? 7 : now.getDay();
    const start = article.startDate;
    // Compared by its parts: the old check compared JSON texts, which differ when the same day's fields come in another order
    const startsToday = !!start && start.year === now.getFullYear() && start.month === now.getMonth() + 1 && start.day === now.getDate();
    if (ruleValue.startDay && startsToday && weekday !== ruleValue.startDay) return false;

    const rules = choice?.assetRules?.value?.rules ?? [];
    const chosen = choice?.startDate;
    for (const rule of rules.map(fromRule)) {
      if (chosen && rule.day === weekday && now.getFullYear() === chosen.year && now.getMonth() === chosen.month - 1 && now.getDate() === chosen.day) {
        if (rule.toHours < now.getHours() || (rule.toHours === now.getHours() && rule.toMinutes < now.getMinutes())) return false;
      }
    }
  }

  if (choice?.seats && choice.seats.length !== amount) return false;
  return true;
}

/** A slot rule such as `#D2F1200T1300`: weekday 2, from 12:00 to 13:00 */
function fromRule(rule: string): {day: number; fromHours: number; fromMinutes: number; toHours: number; toMinutes: number} {
  return {
    day: parseInt(rule.substring(2, 3), 10),
    fromHours: parseInt(rule.substring(4, 6), 10),
    fromMinutes: parseInt(rule.substring(6, 8), 10),
    toHours: parseInt(rule.substring(9, 11), 10),
    toMinutes: parseInt(rule.substring(11, 13), 10),
  };
}
