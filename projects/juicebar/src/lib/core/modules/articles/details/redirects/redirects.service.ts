import {inject, Injectable} from '@angular/core';
import {MediaFile} from '../../../../shared/components/media/media.types';
import {Juice} from '../../../../shared/services/juice.service';
import {Result} from '../../../../shared/types/Result';
import {ArticlesService} from '../../articles.service';
import {REDIRECTS_COLLECTION, RedirectOwner} from './redirects-shared';

/** The media details the old dialogs stored a tile's image with */
export interface RedirectImageDetails {
  key: string;
  mediaType: string;
  alt_text: Record<string, string>;
  title: Record<string, string>;
  file: string;
}

/**
 * The redirect dialogs' backend calls: the media service's `store`, which no lib service has, and the record's
 * attributes through the articles service, as the old dialogs sent them.
 */
@Injectable({providedIn: 'root'})
export class RedirectsService {
  private readonly juice = inject(Juice);
  private readonly articles = inject(ArticlesService);

  /** The backend's media service: stores a file in a collection under a reference */
  store(collection: string, reference: string, media: RedirectImageDetails, file: File): Promise<Result<MediaFile>> {
    return this.juice.request('media', 'store', [collection, reference, media], file);
  }

  /** A tile's image, stored under the record in the language's title, named after the file */
  storeImage(owner: RedirectOwner, file: File, language: string): Promise<Result<MediaFile>> {
    return this.store(REDIRECTS_COLLECTION, owner._id.toString(), {
      key: 'image',
      mediaType: file.type,
      alt_text: {},
      title: {[language]: file.name},
      file: file.name,
    }, file);
  }

  /** All the article's attributes, with `updateAttributes` */
  saveAttributes(owner: RedirectOwner, attributes: Record<string, any>): Promise<Result> {
    return this.articles.updateAttributes(owner._id, attributes);
  }
}
