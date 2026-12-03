import {inject, Injectable} from '@angular/core';
import {Juice} from '../../../shared/services/juice.service';
import {Article} from '../../articles/articles.types';

/**
 * The call the old "Edit article" dialog made to the offers service itself (not to the HTTP route the offers
 * service's `getArticle` keeps): the article as the backend stores it, checked against the offers role.
 */
@Injectable({providedIn: 'root'})
export class EditArticleDialogService {
  private readonly juice = inject(Juice);

  getArticle(articleId: string): Promise<Article | null> {
    return this.juice.request('juicecommerce:offers', 'getArticle', [articleId]);
  }
}
