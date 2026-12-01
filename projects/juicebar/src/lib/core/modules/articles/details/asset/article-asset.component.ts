import {Component, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  FormFieldComponent,
  LabelComponent,
  OptionComponent,
  SelectComponent,
  TimepickerComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {HelperService, TimeFormat} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ArticleLedgerAsset as LedgerAsset} from '../../articles.types';

/** The ledger asset an article sells, as the article keeps it in `attributes.asset` */
export interface ArticleAssetLink {
  _id: string;
  type?: string;
  /** Only their times count; their day is 1 January 1970 */
  validityBefore?: Date | string | null;
  validityAfter?: Date | string | null;
}

/** How many assets "Assets" offers at a time */
const OFFERED = 5;

/** The day of the validity times */
const VALIDITY_DAY = {year: 1970, month: 1, day: 1};

/**
 * The asset page of an article, at `add-asset`, to which no tab leads: the ledger asset the article sells, among the
 * assets of the staff member's first wallet, and for an NFT asset the times its tickets are valid before and after.
 */
@Component({
  selector: 'app-article-asset',
  templateUrl: './article-asset.component.html',
  styleUrl: './article-asset.component.scss',
  imports: [
    CardComponent,
    ReactiveFormsModule,
    FormFieldComponent,
    LabelComponent,
    SelectComponent,
    OptionComponent,
    TimepickerComponent,
    ButtonComponent,
    PromiseButtonDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticleAssetComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly ledger = inject(AssetsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly helper = inject(HelperService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  protected readonly article = signal<Article | null>(null);
  /** What "Assets" offers */
  protected readonly assets = signal<LedgerAsset[]>([]);
  /** The chosen asset's id */
  protected readonly chosen = signal<string>('');
  /** "Ticket valid before" and "Ticket valid after" */
  protected readonly showTimes = signal(false);
  protected readonly times = new FormGroup({
    before: new FormControl<TimeFormat | null>(null),
    after: new FormControl<TimeFormat | null>(null),
  });
  protected readonly savePromise = signal<Promise<void> | null>(null);
  /** The type of the page's previous save: `nft` once an asset named "…#" was saved, none at first */
  private type = '';
  private fetchRequest = 0;
  private choiceRequest = 0;

  async ngOnInit(): Promise<void> {
    const id = articleIdOf(this.route);
    if (!id) return;
    const result = await this.articles.get(id);
    if (!result?.success || !result.payload) return;
    const article = result.payload;
    this.article.set(article);
    const asset: ArticleAssetLink | undefined = article.attributes?.['asset'];
    if (!asset) {
      void this.fetch({archived: false});
    } else {
      this.chosen.set(asset._id);
      // The assets with the article's asset's name, so it shows chosen
      void this.ledger.get<LedgerAsset>(asset._id).then(read => {
        if (read?.payload) void this.fetch({name: read.payload.name});
      });
      this.showTimes.set(asset.type == 'nft');
      this.times.setValue({
        before: this.helper.timeForTimepicker(asset.validityBefore),
        after: this.helper.timeForTimepicker(asset.validityAfter),
      });
    }
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.autoLanguage.transform(article.name),
      link: ARTICLES_URL,
    });
  }

  /** Opening "Assets" offers the first assets not archived */
  protected opened(): void {
    void this.fetch({archived: false});
  }

  /** Typing reads the assets not archived with the text as the name filter */
  protected typed(name: string): void {
    void this.fetch({name, archived: false});
  }

  /** A chosen asset is read; the times show for a master asset. Cleared, nothing is read and the times stay. */
  protected async choose(assetId: string | null): Promise<void> {
    this.chosen.set(assetId ?? '');
    if (!assetId) return;
    const request = ++this.choiceRequest;
    const result = await this.ledger.get<LedgerAsset>(assetId);
    if (request === this.choiceRequest) this.showTimes.set(!!result?.payload?.master);
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  /** The chosen asset with its type and the two times on 1 January 1970, the article's type `asset`; no notice */
  private async store(): Promise<void> {
    const article = this.article();
    const assetId = this.chosen();
    if (!article || !assetId) return;
    const asset = (await this.ledger.get<LedgerAsset>(assetId))?.payload;
    if (!asset) return;
    if (asset.name?.endsWith('#')) this.type = 'nft';
    const {before, after} = this.times.getRawValue();
    const link: ArticleAssetLink = {
      _id: assetId,
      type: this.type,
      validityBefore: this.helper.toDBDate({...VALIDITY_DAY, ...before}),
      validityAfter: this.helper.toDBDate({...VALIDITY_DAY, ...after}),
    };
    await this.articles.put(article._id, {attributes: {asset: link}, type: 'asset'});
  }

  /** 5 assets of the staff member's first wallet */
  private async fetch(filters: {name?: string, archived?: boolean}): Promise<void> {
    const address = this.juicebox.getUser()?.wallets?.[0]?.address;
    if (!address) return;
    const request = ++this.fetchRequest;
    const result = await this.ledger.fetchAll<{assets?: LedgerAsset[]}>(0, OFFERED, address, {filters});
    if (request === this.fetchRequest) this.assets.set(result?.payload?.assets ?? []);
  }
}
