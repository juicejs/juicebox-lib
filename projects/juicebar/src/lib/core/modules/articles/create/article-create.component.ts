import {Component, inject, signal, viewChild} from '@angular/core';
import {Router} from '@angular/router';
import {ButtonComponent, CardComponent} from '../../../../ui-components';
import {ListingStateService} from '../../../shared/components/listing-pane/listing-pane';
import {PromiseButtonDirective} from '../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {ARTICLES_URL} from '../articles-shared';
import {ArticlesTranslationPipe} from '../i18n/articles.translation';
import {ARTICLES_LISTING_STATE} from '../listing/articles-listing.state';
import {ArticleFormComponent} from './article-form.component';

/**
 * The page that creates an article: the article form, with "Create" at its foot, off while the form is not valid and
 * spinning while it creates. Once the article is created, "Article created" shows and the listing opens.
 */
@Component({
  selector: 'app-article-create',
  templateUrl: './article-create.component.html',
  styleUrl: './article-create.component.scss',
  imports: [ArticleFormComponent, ButtonComponent, CardComponent, PromiseButtonDirective, ArticlesTranslationPipe],
  providers: [ArticlesTranslationPipe],
})
export class ArticleCreateComponent {
  private readonly juicebox = inject(JuiceboxService);
  private readonly router = inject(Router);
  private readonly listingStates = inject(ListingStateService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly form = viewChild.required(ArticleFormComponent);

  protected readonly valid = signal(false);
  protected readonly creating = signal(false);

  /** "Create": the form creates the article; a refusal shows there and the form stays */
  protected async create(): Promise<void> {
    this.creating.set(true);
    try {
      await this.form().submit();
    } finally {
      this.creating.set(false);
    }
  }

  /** Created, by "Create" or by Enter in a field: the listing opens afresh, on its first page */
  protected async created(): Promise<void> {
    this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('Article created'));
    this.listingStates.forget(ARTICLES_LISTING_STATE);
    await this.router.navigateByUrl(ARTICLES_URL);
  }
}
