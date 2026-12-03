/**
 * One row of an offer's visitors: a customer who bought one of the offer's articles, as the customers module keeps
 * them, with the quantity added. (juicebar.offers.visitors)
 */
export interface OfferVisitor {
  id: string;
  firstname?: string;
  lastname?: string;
  email?: string;
  title?: string;
  quantity?: number;
}

/** What the offers service answers for an offer's visitors: every row at once, and their number */
export interface OfferVisitors {
  owners: OfferVisitor[];
  count: number;
}
