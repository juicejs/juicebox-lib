import {Component, computed, inject, OnInit, output, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {
  ButtonComponent,
  DIALOG_DATA,
  DialogActionsComponent,
  DialogContentComponent,
  DialogRef,
  DialogTitleComponent,
  FormFieldComponent,
  LabelComponent,
  OptionComponent,
  SelectComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {listedName} from '../../../articles/listing/article-rows';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';

/** What the Articles tab gives the dialog */
export interface AddArticleDialogData {
  billboardId: string;
}

/** How many articles a search reads */
const PAGE_SIZE = 10;

/**
 * "Add article": the articles of type `product` whose name holds the text typed, read again with each key, the
 * billboard's own ones offered but off. "Add" works once an article was chosen: it adds the chosen ones to the billboard,
 * hands the billboard's articles followed by them back to the tab (`added`), clears the choice and reads again as on
 * opening; the dialog stays open. "Cancel" and the × close it.
 */
@Component({
  selector: 'app-billboard-add-article-dialog',
  templateUrl: './add-article-dialog.component.html',
  styleUrl: './add-article-dialog.component.scss',
  imports: [
    ReactiveFormsModule,
    DialogTitleComponent,
    DialogContentComponent,
    DialogActionsComponent,
    FormFieldComponent,
    LabelComponent,
    SelectComponent,
    OptionComponent,
    ButtonComponent,
    PromiseButtonDirective,
    BillboardsTranslationPipe,
  ],
  providers: [BillboardsTranslationPipe],
})
export class AddArticleDialogComponent implements OnInit {
  private readonly billboards = inject(BillboardsService);
  private readonly articles = inject(ArticlesService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialogRef = inject(DialogRef);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly data = inject<AddArticleDialogData>(DIALOG_DATA);
  private readonly language = this.juicebox.getLanguage();

  /** The billboard's articles as the dialog read them, followed by the ones each "Add" added */
  readonly added = output<string[]>();

  protected readonly chosen = new FormControl<string[]>([], {nonNullable: true});
  /** An article was chosen since the dialog opened or since the last "Add", even if unchosen again */
  protected readonly wasChosen = signal(false);
  /** The articles the last search found */
  private readonly found = signal<Article[]>([]);
  /** The billboard's `articles` as last read */
  private readonly billboardArticles = signal<string[]>([]);

  /** The articles offered: by their name after its language's code; the billboard's own ones off */
  protected readonly options = computed(() => {
    const held = new Set(this.billboardArticles().map(String));
    const missing = String(this.i18n.transform('missing_name_translation'));
    return this.found().map(article => {
      const name = listedName(article.name, this.language);
      const label = !name ? '' : name.missing ? missing : name.code ? `[${name.code}] ${name.text}` : name.text;
      return {id: article._id, label, disabled: held.has(String(article._id))};
    });
  });
  protected readonly addPromise = signal<Promise<void> | null>(null);

  /** Count the readings, so a slower older answer can't replace a newer one */
  private searchRequest = 0;
  private billboardRequest = 0;

  constructor() {
    this.chosen.valueChanges.pipe(takeUntilDestroyed()).subscribe(ids => {
      if (ids.length) this.wasChosen.set(true);
    });
  }

  /** As the old dialog: the articles and the billboard, and the billboard once more */
  ngOnInit(): void {
    this.search('');
    void this.readBillboard();
  }

  /** Each key typed: the articles found for the field's text, and the billboard again; the choice stays */
  protected search(term: string): void {
    void this.findArticles(term);
    void this.readBillboard();
  }

  /** Does nothing until an article was chosen */
  add(): void {
    if (!this.wasChosen()) return;
    this.addPromise.set(this.addChosen());
  }

  protected close(): void {
    this.dialogRef.close();
  }

  /** `addtoBillboard` with `{article: <the chosen ids>}`; no notice, and the answer is not looked at */
  private async addChosen(): Promise<void> {
    const ids = [...this.chosen.value];
    const articles = [...this.billboardArticles(), ...ids];
    await this.billboards.addtoBillboard(this.data.billboardId, {article: ids}).catch(() => null);
    this.added.emit(articles);
    this.chosen.setValue([]);
    this.wasChosen.set(false);
    this.search('');
  }

  /** Posts to `/juicebox/articles/search/0/10` and offers the answer's `items` */
  private async findArticles(term: string): Promise<void> {
    const request = ++this.searchRequest;
    const query = [{property: 'name', fullText: true, language: this.language, term}];
    const answer = await this.articles.search(query, 0, PAGE_SIZE, {language: this.language, type: 'product'}).catch(() => null);
    if (request !== this.searchRequest) return;
    this.found.set(Array.isArray(answer?.items) ? answer.items : []);
  }

  /** The billboard's `articles`; they stay as they were where the billboard cannot be read */
  private async readBillboard(): Promise<void> {
    const request = ++this.billboardRequest;
    const result = await this.billboards.get(this.data.billboardId).catch(() => null);
    if (request !== this.billboardRequest || !result?.success || !result.payload) return;
    this.billboardArticles.set((result.payload.articles ?? []).map(String));
  }
}
