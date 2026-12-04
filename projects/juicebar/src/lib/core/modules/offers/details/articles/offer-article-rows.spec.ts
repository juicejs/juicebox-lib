import {
  articleCopy,
  availabilityBar,
  availableToday,
  EMPTY_BAR,
  inOfferOrder,
  moved,
  priceCell,
  storedOrder,
} from './offer-article-rows';
import {OfferArticle} from './offer-articles.types';

const RATES = [{key: 'vat:19', name: 'Standard', value: 19}];

describe('offer article rows', () => {
  it('a ticket shows the free quantity of its first slot today, at most the available quantity', () => {
    const ticket: OfferArticle = {_id: 't', type: 'ticket', stocks: [{strategy: 'ticketstock'}]};
    const slot = {quantity: 8, quantityInSlot: 5, volume: [{start: '2026-12-03T10:00', end: '2026-12-03T11:00'}]};
    expect(availableToday(ticket, {quantity: 20, volume: [slot]})).toBe(5);
    expect(availableToday(ticket, {quantity: 3, volume: [slot]})).toBe(3);
  });

  it('an article without stocks, or whose availability is not read, shows 0', () => {
    expect(availableToday({_id: 'a', type: 'product'}, null)).toBe(0);
    expect(availableToday({_id: 'a', type: 'product', stocks: [{strategy: 'stock'}]}, null)).toBe(0);
  });

  it('shows the gross of the first price without trailing zeros; nothing for an empty list, 0 without a list', () => {
    expect(priceCell([{net: 10, vat: 'vat:19'}], RATES)).toBe(11.9);
    expect(priceCell([{net: 10, vat: 'vat:7'}], RATES)).toBe('');
    expect(priceCell([], RATES)).toBe('');
    expect(priceCell(undefined, RATES)).toBe(0);
  });

  it('lists the articles in the order the offer keeps them; one it does not hold yet goes last', () => {
    const rows = [{_id: 'A'}, {_id: 'N'}, {_id: 'C'}, {_id: 'B'}];
    expect(inOfferOrder(rows, ['B', 'A', 'C']).map(row => row._id)).toEqual(['B', 'A', 'C', 'N']);
  });

  it('moves the first up to the end and the last down to the top', () => {
    expect(moved(['A', 'B', 'C'], 0, 'up')).toEqual(['B', 'C', 'A']);
    expect(moved(['A', 'B', 'C'], 2, 'down')).toEqual(['C', 'A', 'B']);
    expect(moved(['A', 'B', 'C'], 1, 'up')).toEqual(['B', 'A', 'C']);
    expect(moved(['A', 'B', 'C'], 1, 'down')).toEqual(['A', 'C', 'B']);
  });

  it('stores the listed articles in the places they held, an archived one staying in its place', () => {
    // A, X, B, C with X archived and not listed: moving C up lists A, C, B
    expect(storedOrder(['A', 'X', 'B', 'C'], ['A', 'C', 'B'])).toEqual(['A', 'X', 'C', 'B']);
    expect(storedOrder(['A', 'B', 'C'], ['C', 'A', 'B'])).toEqual(['C', 'A', 'B']);
    // An id held twice keeps two places and gets no third
    expect(storedOrder(['A', 'B', 'A'], ['B', 'A', 'A'])).toEqual(['B', 'A', 'A']);
  });

  it('a coupon\'s bar shows "available / balance / total" over its total', () => {
    const bar = availabilityBar('coupon', {quantity: 4, volume: {balance: 6, total: 10}});
    expect(bar.text).toBe('4 / 6 / 10');
    expect(bar.fill).toBe(60);
    expect(bar.overlay).toBe(40);
  });

  it('a product\'s bar runs to the total, another article\'s to the available plus the withdrawn', () => {
    expect(availabilityBar('product', {quantity: 5, total: 20}).text).toBe('5 / 20');
    expect(availabilityBar('ticket', {quantity: 5, withdrawn: 15}).text).toBe('5 / 20');
    expect(availabilityBar('ticket', null)).toBe(EMPTY_BAR);
  });

  it('copies "Summer Ticket" as "Summer Ticket(1)" with its first price, its stock\'s asset and its texts, leaving the row', () => {
    const row: OfferArticle = {
      _id: 'a1',
      type: 'ticket',
      title: {en_GB: 'Summer Ticket'},
      shortDescription: {en_GB: 'Short', de_DE: 'Kurz'},
      description: {de_DE: 'Lang'},
      price: [{net: 10, vat: 'vat:19'}, {net: 5, vat: 'vat:19'}],
      stocks: [{strategy: 'ticketstock', quantity: 50, attributes: {asset: 'asset1'}}],
      attributes: {projectId: 'P1'},
      public: true,
    };
    const before = structuredClone(row);
    const {create, update} = articleCopy(row, 'en_GB', text => text.toLowerCase().replace(/\W+/g, '-'), 12);
    expect(create).toEqual({
      name: 'Summer Ticket(1)',
      slug: 'summer-ticket-1-',
      type: 'ticket',
      price: {net: 10, vat: 'vat:19'},
      stocks: {strategy: 'ticketstock', quantity: 50, attributes: {asset: 'asset1'}, params: {ticket: 'asset1'}},
      attributes: {projectId: 'P1', totalQuantity: 12},
    });
    expect(update).toEqual({...create, shortDescription: 'Short', public: true});
    expect(row).toEqual(before);
  });
});
