import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../../shared/services/juice.service';
import {Result} from '../../../../shared/types/Result';
import {TransferStrategy, TransferTarget} from './offer-articles.types';

/**
 * The ledger's (JuiceChain's) transfer calls of the old admin's `AssetsService` that the "Transfer" dialog makes, with
 * their names and arguments. Other projects share the backend: keep the service, the methods and the payloads.
 */
@Injectable({providedIn: 'root'})
export class TransferAssetsService {
  private readonly juice = inject(Juice);

  /** The ledger's transfer strategies, each by its key and name */
  getTransferStrategies(): Promise<TransferStrategy[]> {
    return this.juice.request('juicechain', 'getTransferStrategies', []);
  }

  /** The targets of a strategy for a text */
  getTransferTargets(data: string, key: string | null): Promise<TransferTarget[]> {
    return this.juice.request('juicechain', 'getTransferStrategyTargets', [key, {token: data}]);
  }

  /** Transfers an amount of an asset from an address to a target by a strategy, with a payload */
  performTargetTransfer(key: string, target: string, asset: string | undefined, amount: number,
                        originAddress: string | undefined, payload: string): Promise<Result<boolean>> {
    return this.juice.request('juicechain', 'performTargetTransfer', [key, {
      target,
      asset,
      amount,
      originAddress,
      payload,
    }]);
  }
}
