import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../../shared/services/juice.service';

/** The ledger's (JuiceChain's) content of an asset, as the old admin's `AssetsService` set it */
@Injectable({providedIn: 'root'})
export class AssetContentService {
  private readonly juice = inject(Juice);

  /** Sets one content property of an asset */
  setContentProperty(assetId: string, property: string, value: {type: string; value: unknown}): Promise<unknown> {
    return this.juice.request('juicechain:assets', 'setContentProperty', [assetId, property, value]);
  }
}
