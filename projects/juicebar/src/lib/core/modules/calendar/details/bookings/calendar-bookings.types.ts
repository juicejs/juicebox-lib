/** A listed booking with what its row shows */
export interface BookingRow {
  _id: string;
  title: string;
  /** As `dd.MM.yy HH:mm` in the browser's time zone; empty where it has none */
  start: string;
  end: string;
  /** The first customer's first and last name, as far as it has them */
  customer: string;
}
