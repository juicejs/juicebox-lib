import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../shared/services/juice.service';
import {Result} from '../../../shared/types/Result';

/** A parameter a stock strategy asks for: `number`, `text`, `reference:asset` or another type */
export interface StockStrategyParameter {
  type?: string;
  required?: boolean;
  [key: string]: any;
}

/** A stock strategy the backend offers for an article type, with its parameters by name */
export interface StockStrategy {
  key: string;
  name: string;
  params?: Record<string, StockStrategyParameter>;
}

/**
 * The stock call of the old article form, with its service, method and arguments. Other projects share the backend:
 * keep the call as it is.
 */
@Injectable({providedIn: 'root'})
export class StockStrategiesService {
  private readonly juice = inject(Juice);

  /** The stock strategies for an article type */
  getAvailableStockStrategies(articleType: string): Promise<Result<StockStrategy[]>> {
    return this.juice.request('juicecommerce:stocks', 'getAvailableStockStrategies', [articleType]);
  }
}
