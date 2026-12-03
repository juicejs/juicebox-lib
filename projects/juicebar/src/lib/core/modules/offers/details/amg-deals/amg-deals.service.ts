import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../../shared/services/juice.service';
import {ZohoEventReport} from './amg-deals.types';

/** AMG's Zoho service, which only AMG's backend has; the old page called it as the request below */
@Injectable({providedIn: 'root'})
export class AmgDealsService {
  private readonly juice = inject(Juice);

  /** The offer's deals, states and products from Zoho; with `update` read afresh, else maybe as the backend kept them */
  getEventReport(offerId: string, options?: unknown, update?: boolean): Promise<ZohoEventReport> {
    return this.juice.request('zoho', 'getEventReport', [offerId, options, update]);
  }
}
