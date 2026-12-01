import {inject, Injectable} from '@angular/core';
import {Juice} from '../../services/juice.service';
import {Result} from '../../types/Result';
import {LedgerAsset, LedgerAssetsPage, LedgerPublishersPage} from './asset-selector.types';

/**
 * The ledger (JuiceChain) calls of the old admin's `AssetsService` that the asset selector makes, with their names and
 * arguments: the publishers, a publisher's assets, and one asset with its strategy. Other projects share the backend:
 * keep the services, the method names, the argument order and the payloads as they are.
 */
@Injectable({providedIn: 'root'})
export class AssetsService {
  private readonly juice = inject(Juice);

  /** A page of the publishers; `page` starts at 0 */
  fetchPublishers(page: number, limit: number, query: object): Promise<Result<LedgerPublishersPage>> {
    return this.juice.request('juicechain:publishers', 'fetch', [page, limit, query]);
  }

  /** A page of a publisher's assets; `page` starts at 0. A caller may name the shape it reads of the answer */
  fetchAll<T = LedgerAssetsPage>(page: number, limit: number, address: string, query: object): Promise<Result<T>> {
    return this.juice.request('juicechain:assets', 'fetch', [page, limit, address, query]);
  }

  /** One asset, with its strategy. A caller may name the shape it reads of the answer */
  get<T = LedgerAsset>(id: string): Promise<Result<T>> {
    return this.juice.request('juicechain:assets', 'get', [id]);
  }
}
