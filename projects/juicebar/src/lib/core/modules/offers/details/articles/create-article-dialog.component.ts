import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {Component, inject, signal, viewChild} from '@angular/core';
import {
  ButtonComponent,
  DialogActionsComponent,
  DialogContentComponent,
  DialogTitleComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Result} from '../../../../shared/types/Result';
import {Article} from '../../../articles/articles.types';
import {ArticleFormComponent} from '../../../articles/create/article-form.component';
import {ArticlesTranslationPipe} from '../../../articles/i18n/articles.translation';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';

/** What the Articles tab gives the dialog */
export interface CreateArticleDialogData {
  offer: Offer;
}

/**
 * "Create article": the articles module's article form. "Create", or Enter in one of its fields, creates the article
 * and adds it to the offer; then "Create" goes away and "Cancel" becomes "Close", the form keeping its values.
 */
@Component({
  selector: 'app-create-article-dialog',
  templateUrl: './create-article-dialog.component.html',
  styleUrl: './create-article-dialog.component.scss',
  imports: [
    ArticleFormComponent,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    ButtonComponent,
    PromiseButtonDirective,
    OffersTranslationPipe,
  ],
  providers: [OffersTranslationPipe, ArticlesTranslationPipe],
})
export class CreateArticleDialogComponent {
  private readonly offers = inject(OffersService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);
  private readonly i18n = inject(OffersTranslationPipe);
  /** The backend's errors are the articles module's labels */
  private readonly articlesI18n = inject(ArticlesTranslationPipe);
  private readonly data: CreateArticleDialogData = inject(DIALOG_DATA);
  private readonly form = viewChild.required(ArticleFormComponent);

  protected readonly valid = signal(false);
  protected readonly creating = signal(false);
  /** The article was created: "Create" goes away, "Cancel" reads "Close" */
  protected readonly completed = signal(false);
  /** The adding of the article the form created last */
  private adding: Promise<void> = Promise.resolve();

  /** "Create": the form creates the article (a refusal shows there and the dialog stays), then it is added */
  protected async create(): Promise<void> {
    this.creating.set(true);
    try {
      await this.form().submit();
      await this.adding;
    } finally {
      this.creating.set(false);
    }
  }

  /** The form created an article, by "Create" or by Enter in a field: it is added to the offer */
  protected created(result: Result<Article>): Promise<void> {
    this.adding = this.add(result.payload);
    return this.adding;
  }

  protected close(): void {
    this.dialogRef.close(true);
  }

  /** "Article created" where the adding succeeded, else the backend's error; either way the dialog is done */
  private async add(article: Article | undefined): Promise<void> {
    const result = article?._id ? await this.offers.addArticle(this.data.offer._id, article._id).catch(() => null) : null;
    this.completed.set(true);
    if (result?.success) {
      // As the old dialog: the title "Article created", the text "Success"
      this.juicebox.showToast('success', this.i18n.transform('Article created'), this.i18n.transform('success'));
    } else {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.articlesI18n.transform(result?.error));
    }
  }
}
