import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../../shared/services/juice.service';

/** The project's Zoho CRM, as the old Attribute tab of "Edit article" asked it. Only projects with Zoho have it. */
@Injectable({providedIn: 'root'})
export class ZohoService {
  private readonly juice = inject(Juice);

  /** The article as a CRM product; nothing where Zoho does not know it */
  searchCrmProduct(articleId: string): Promise<unknown> {
    return this.juice.request('zoho', 'searchCrmProduct', [articleId]);
  }
}
