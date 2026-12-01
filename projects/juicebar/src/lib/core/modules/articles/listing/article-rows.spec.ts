import {Article} from '../articles.types';
import {
  articleCopy,
  availableQuantity,
  grossPrice,
  listedName,
  missesTranslation,
  offerName,
  slotQuantity,
  stockQuantity,
} from './article-rows';

const slugify = (text: string) => text.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, '');

function article(values: Partial<Article>): Article {
  return {_id: 'a1', type: 'product', name: {en_GB: 'Rope'}, ...values};
}

describe('article rows', () => {
  it('shows the name in the admin\'s language after its code, else the first language\'s', () => {
    expect(listedName({en_GB: 'Rope', de_DE: 'Seil'}, 'en_GB')).toEqual({code: 'EN', text: 'Rope', missing: false});
    expect(listedName({de_DE: 'Seil'}, 'en_GB')).toEqual({code: 'DE', text: 'Seil', missing: false});
    expect(listedName({}, 'en_GB')).toEqual({code: null, text: '', missing: true});
    expect(listedName('Rope', 'en_GB')).toEqual({code: null, text: 'Rope', missing: false});
  });

  it('a net of 10 with the VAT key of a 19 % rate is a price of 11.9; an unknown key gives none', () => {
    const rates = [{key: 'vat:19', value: 19}];
    expect(grossPrice(article({prices: [{net: 10, vat: 'vat:19'}]}), rates)).toBe(11.9);
    expect(grossPrice(article({prices: [{net: 10, vat: 'vat:7'}]}), rates)).toBeNull();
    expect(grossPrice(article({}), rates)).toBeNull();
  });

  it('the quantity is the first stock\'s, 0 without stocks and none for an asset', () => {
    expect(stockQuantity(article({stocks: [{strategy: 's', quantity: 4}, {strategy: 's', quantity: 9}]}))).toBe(4);
    expect(stockQuantity(article({}))).toBe(0);
    expect(stockQuantity(article({type: 'asset', stocks: [{strategy: 's', quantity: 4}]}))).toBeNull();
  });

  it('a slot\'s free quantity is the lower of its quantity and its quantity in slot', () => {
    expect(slotQuantity({quantity: 5, quantityInSlot: 3})).toBe(3);
    expect(slotQuantity({quantity: 2, quantityInSlot: 3})).toBe(2);
    expect(slotQuantity({quantityInSlot: 7})).toBe(7);
    expect(slotQuantity({})).toBe(0);
  });

  it('a ticket with slots has its first slot\'s free quantity, at most the available quantity', () => {
    const ticket = article({type: 'ticket', stocks: [{strategy: 'ticketstock'}]});
    const slot = (quantity: number) => ({quantity, volume: [{start: 1, end: 2}]});
    expect(availableQuantity(ticket, {quantity: 20, volume: [slot(8), slot(3)]})).toBe(8);
    expect(availableQuantity(ticket, {quantity: 5, volume: [slot(8)]})).toBe(5);
    expect(availableQuantity(ticket, {quantity: 5, volume: []})).toBe(5);
  });

  it('a package\'s slots are its calendar; another article has its available quantity, 0 where none is given', () => {
    const pack = article({type: 'package', stocks: [{strategy: 'packagestock'}]});
    expect(availableQuantity(pack, {quantity: 10, volume: {calendar: [{quantity: 4, volume: [{start: 1, end: 2}]}]}})).toBe(4);
    const product = article({stocks: [{strategy: 'stock'}]});
    expect(availableQuantity(product, {quantity: 12, volume: [{quantity: 1, volume: [{start: 1, end: 2}]}]})).toBe(12);
    expect(availableQuantity(product, {})).toBe(0);
  });

  it('an article without stocks has no availability', () => {
    expect(availableQuantity(article({}), {quantity: 3})).toBeNull();
  });

  it('warns of a privacy reason about a missing translation, in any case', () => {
    expect(missesTranslation(article({attributes: {privacyReason: ['Missing Translation de_DE']}}))).toBe(true);
    expect(missesTranslation(article({attributes: {privacyReason: ['no price']}}))).toBe(false);
    expect(missesTranslation(article({}))).toBe(false);
  });

  it('names an offer in English for an English admin, else in German, else in its first language', () => {
    expect(offerName({_id: 'o', name: {en_GB: 'Gala', de_DE: 'Gala DE'}}, 'en_GB')).toBe('Gala');
    expect(offerName({_id: 'o', name: {en_GB: 'Gala', de_DE: 'Gala DE'}}, 'de_DE')).toBe('Gala DE');
    expect(offerName({_id: 'o', name: {fr_FR: 'Gala FR'}}, 'en_GB')).toBe('Gala FR');
  });

  it('copying "Ticket" creates "Ticket(1)" with its first price and stock, the asset as the ticket, then makes it private', () => {
    const row = article({
      type: 'ticket',
      name: {en_GB: 'Ticket'},
      shortDescription: {en_GB: 'Short'},
      description: {de_DE: 'Nur deutsch'},
      attributes: {channel: 'c1', totalQuantity: 7},
      prices: [{net: 10, vat: 'vat:19', currency: 'EUR'}, {net: 20, vat: 'vat:19'}],
      stocks: [{strategy: 'ticketstock', quantity: 5, attributes: {asset: 'asset-1'}}],
      categories: ['k1'],
      archived: false,
    });
    const copy = articleCopy(row, 'en_GB', slugify);
    expect(copy.create).toEqual({
      name: 'Ticket(1)',
      slug: 'ticket1',
      type: 'ticket',
      attributes: {channel: 'c1'},
      price: {net: 10, vat: 'vat:19', currency: 'EUR'},
      stocks: {strategy: 'ticketstock', quantity: 5, params: {ticket: 'asset-1'}},
    });
    expect(copy.update).toEqual({
      name: 'Ticket(1)',
      slug: 'ticket1',
      attributes: {channel: 'c1'},
      categories: ['k1'],
      schedule: undefined,
      media: undefined,
      archived: false,
      public: false,
      shortDescription: 'Short',
    });
  });

  it('an article without stocks is copied without a stock', () => {
    const copy = articleCopy(article({}), 'en_GB', slugify);
    expect(copy.create['stocks']).toBeUndefined();
    expect('stocks' in copy.create).toBe(false);
  });
});
