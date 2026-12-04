import {Result} from '../../../../shared/types/Result';
import {BILLBOARDS_URL} from '../../billboards-shared';
import {Billboard} from '../../billboards.types';

/** The breadcrumb of a billboard's page: `location`, leading back to the listing, and the title in the admin's language */
export function billboardCrumb(billboard: Billboard | null, language: string, location: string): {location: string; subject: string; link: string} {
  return {location, subject: billboard?.title?.[language] ?? '', link: BILLBOARDS_URL};
}

/** The billboard the backend answered; null where it could not be read */
export function readBillboard(result: Result<Billboard> | null | false | undefined): Billboard | null {
  return result && result.success && result.payload ? result.payload : null;
}
