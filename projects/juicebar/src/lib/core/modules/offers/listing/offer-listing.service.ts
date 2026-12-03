import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../shared/services/juice.service';

/**
 * The listing's calls the offers service doesn't make, as the old listing made them: the delete through the
 * `juicecommerce:offers` service, and the export of the old `ExcelExportService`
 */
@Injectable({providedIn: 'root'})
export class OfferListingService {
  private readonly juice = inject(Juice);

  /** Deletes the offer; the backend keeps its slug as deleted and takes it out of the billboards that list it */
  deleteOffer(offerId: string): Promise<{success: boolean} | false> {
    return this.juice.request('juicecommerce:offers', 'deleteOffer', [offerId]);
  }

  /** The file of the export `strKey` (`/juicebox/exports/<strKey>`); a refusal of the session (403) reloads the page */
  getExport(strKey: string, data: {columns: string[], filters: unknown}): Promise<BlobPart> {
    return this.juice.getHttpUtil().getBlob('/juicebox/exports/' + strKey, data);
  }
}
