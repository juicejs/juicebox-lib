import {ActivatedRoute} from '@angular/router';

/** The module's address: the listing, and where the breadcrumb leads back */
export const BILLBOARDS_URL = '/main/billboards';

/** The opened billboard's id, from a tab's parent route */
export function billboardIdOf(route: ActivatedRoute): string | null {
  return route.parent?.snapshot.paramMap.get('id') ?? null;
}
