import {inject, Injectable} from '@angular/core';
import {MediaFile} from '../../../../shared/components/media/media.types';
import {Juice} from '../../../../shared/services/juice.service';
import {Result} from '../../../../shared/types/Result';

/** The media details the old page stored a content's download with */
export interface AmgDownloadDetails {
  mediaType: Record<string, string>;
  type: string;
  file: string;
  name: string;
  key: string;
  options: Record<string, unknown>;
}

/** The AMG contents page's call that no lib service has: the backend's media service `store`, as the old page sent it */
@Injectable({providedIn: 'root'})
export class AmgContentsService {
  private readonly juice = inject(Juice);

  /** Stores a file in a collection under a reference */
  store(collection: string, reference: string, media: AmgDownloadDetails, file: File): Promise<Result<MediaFile>> {
    return this.juice.request('media', 'store', [collection, reference, media], file);
  }
}
