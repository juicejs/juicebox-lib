import {netPrice} from './add-item/add-item-dialog.component';
import {canAddToCart, ChosenArticle} from './can-add-to-cart';

const NOW = new Date(2026, 10, 22, 12, 0);
const article = (changes: Partial<ChosenArticle> = {}): ChosenArticle =>
  ({_id: 'a1', stocks: [{quantity: 5}], attributes: {}, selectedAmount: 2, ...changes});

describe('canAddToCart', () => {
  it('needs an article, as the old dialog\'s check did', () => {
    expect(canAddToCart(null, null, NOW)).toBe(false);
    expect(canAddToCart(article(), null, NOW)).toBe(true);
  });

  it('refuses an article outside its availability, sold out, or short of stock', () => {
    expect(canAddToCart(article({availability: {range: {from: new Date(2026, 11, 1)}}}), null, NOW)).toBe(false);
    expect(canAddToCart(article({availability: {range: {till: new Date(2026, 10, 1)}}}), null, NOW)).toBe(false);
    expect(canAddToCart(article({attributes: {sold_out: true}}), null, NOW)).toBe(false);
    expect(canAddToCart(article({selectedAmount: 6}), null, NOW)).toBe(false);
  });

  it('lets an article whose stock has no quantity through, as the old check did', () => {
    expect(canAddToCart(article({stocks: [{}]}), null, NOW)).toBe(true);
  });

  it('refuses more than the chosen slot has free, also counting the persons of a group ticket', () => {
    expect(canAddToCart(article(), {slotQuantity: 1}, NOW)).toBe(false);
    expect(canAddToCart(article({totalAmount: 6}), {slotQuantity: 4}, NOW)).toBe(false);
    expect(canAddToCart(article({totalAmount: 4}), {slotQuantity: 4}, NOW)).toBe(true);
  });

  it('keeps a voucher\'s price within its bounds', () => {
    expect(canAddToCart(article(), {price: 60, min_price: 10, max_price: 50}, NOW)).toBe(false);
    expect(canAddToCart(article(), {price: 5, min_price: 10, max_price: 50}, NOW)).toBe(false);
    expect(canAddToCart(article(), {price: 20, min_price: 10, max_price: 50}, NOW)).toBe(true);
  });

  it('refuses a start-day article on its chosen day when today is another weekday (start day Monday, today Sunday)', () => {
    const ruled = (startDate: ChosenArticle['startDate']) => article({attributes: {assetRules: {value: {startDay: 1}}}, startDate});
    expect(canAddToCart(ruled({year: 2026, month: 11, day: 22}), null, NOW)).toBe(false);
    expect(canAddToCart(ruled({year: 2026, month: 11, day: 23}), null, NOW)).toBe(true);
  });

  it('wants as many seats as the quantity', () => {
    expect(canAddToCart(article(), {seats: ['A1']}, NOW)).toBe(false);
    expect(canAddToCart(article(), {seats: ['A1', 'A2']}, NOW)).toBe(true);
  });

  it('refuses today\'s slot once it has ended (rule #D7F1000T1100 on a Sunday at noon)', () => {
    const ruled = article({attributes: {assetRules: {value: {rules: []}}}});
    const choice = {assetRules: {value: {rules: ['#D7F1000T1100']}}, startDate: {year: 2026, month: 11, day: 22}};
    expect(canAddToCart(ruled, choice, NOW)).toBe(false);
    expect(canAddToCart(ruled, {...choice, startDate: {year: 2026, month: 11, day: 29}}, NOW)).toBe(true);
  });
});

describe('netPrice', () => {
  it('takes the VAT out of a voucher\'s price, to five decimals', () => {
    expect(netPrice(119, 19)).toBe(100);
    expect(netPrice(10, 0)).toBe(10);
    expect(netPrice(10, 7)).toBe(9.34579);
    expect(netPrice(10, undefined)).toBeUndefined();
  });
});
