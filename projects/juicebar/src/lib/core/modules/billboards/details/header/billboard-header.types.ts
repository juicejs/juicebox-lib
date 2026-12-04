/** One row of the Header page: a header part as it shows */
export interface HeaderRow {
  index: number;
  name: string;
  /** The label in the admin's language; empty where it has none there */
  label: string;
  /** Home and About us: the label can't be changed, and there is no type or category */
  readOnly: boolean;
  /** Every part but Home can be ticked */
  checkable: boolean;
  /** The part is kept among the billboard's header parts */
  checked: boolean;
  type: string | null;
  category: string | null;
}
