import {SortState} from '../../../ui-components';

/**
 * How ngx-datatable compared two cells when it sorted the rows it was given (the old tabs' client-side sorting):
 * empty as 0, numbers as numbers, anything else as text in any case.
 */
export function compareCells(first: unknown, second: unknown): number {
  const a = first ?? 0;
  const b = second ?? 0;
  if (a instanceof Date && b instanceof Date) return a < b ? -1 : a > b ? 1 : 0;
  if (isNumeric(a) && isNumeric(b)) {
    const difference = parseFloat(String(a)) - parseFloat(String(b));
    return difference < 0 ? -1 : difference > 0 ? 1 : 0;
  }
  const textA = String(a).toLowerCase();
  const textB = String(b).toLowerCase();
  return textA < textB ? -1 : textA > textB ? 1 : 0;
}

/** The rows sorted by a column, ascending or descending; unsorted without a sort. Equal rows keep their order. */
export function sortRows<T extends object>(rows: T[], sort: SortState): T[] {
  if (!sort.prop || (sort.dir !== 'asc' && sort.dir !== 'desc')) return rows;
  const direction = sort.dir === 'desc' ? -1 : 1;
  const prop = sort.prop as keyof T;
  return [...rows].sort((a, b) => direction * compareCells(a[prop], b[prop]));
}

function isNumeric(value: unknown): boolean {
  return !Number.isNaN(parseFloat(String(value))) && Number.isFinite(Number(value));
}
