/** Texts kept per language code, or one text */
export type AssetTexts = Record<string, string> | string;

/** One content property of a ledger asset */
export interface AssetContentProperty {
  type?: string;
  label?: AssetTexts;
  value?: any;
}

/** A ledger asset, as `juicechain:assets` gives it */
export interface LedgerAsset {
  id: string;
  title?: AssetTexts;
  content?: Record<string, AssetContentProperty>;
  tags?: string[];
  /** What is left of it; for an asset read again, its strategy's `activeTicketsNumber` where it has one */
  quantity?: number;
  amount?: number;
  poolBalance?: number | object;
  strategy?: {key?: string; params?: Record<string, any>};
  [key: string]: any;
}

/** A kind of asset the selector searches: its label, the asset type it lists, and whether it may be chosen */
export interface AssetKind {
  name: string;
  filter: string;
  disabled: boolean;
}

/** What the asset dialog starts with */
export interface AssetSearchDialogData {
  /** The kind's name it starts on */
  type: string;
  types: AssetKind[];
}

export interface LedgerPublisher {
  address: string;
  organisation_id?: string;
  [key: string]: any;
}

export interface LedgerPublishersPage {
  publishers: LedgerPublisher[];
  count: number;
}

export interface LedgerAssetsPage {
  assets: LedgerAsset[];
  count: number;
}

/**
 * The old article form's asset kinds, by the article type they sell: a kind is off unless the `juicecommerce:articles`
 * configuration has its type and does not mark it `disabled`.
 */
export const ASSET_KINDS: ReadonlyArray<Pick<AssetKind, 'name' | 'filter'>> = [
  {name: 'tickets', filter: 'ticket'},
  {name: 'package', filter: 'package'},
  {name: 'vouchers', filter: 'voucher'},
  {name: 'coupons', filter: 'coupon'},
];
