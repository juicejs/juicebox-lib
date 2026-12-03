import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../../shared/services/juice.service';
import {Result} from '../../../../shared/types/Result';
import {Venue} from './offer-details-tab.types';

/** The backend's `venues` service, as the old admin's VenuesService read it for an offer's "Select venue" */
@Injectable({providedIn: 'root'})
export class VenuesService {
  private readonly juice = inject(Juice);

  fetch(page: number, pagesize: number, options: Record<string, unknown>): Promise<Result<{items: Venue[]; count?: number}>> {
    return this.juice.request('venues', 'fetch', [page, pagesize, options]);
  }
}
