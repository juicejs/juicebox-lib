import {Component, computed, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {ButtonComponent, CardComponent, FormFieldComponent, InputDirective, LabelComponent, SlideToggleComponent} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {ChannelService} from '../../../../shared/services/channel.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ARTICLES_URL, articleIdOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article, ArticleLedgerAsset as LedgerAsset} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';

/** One attribute field the project keeps for its articles, a configuration of the schema `juicecommerce:article:attribute` */
export interface ArticleAttributeField {
  key: string;
  name: string | Record<string, string>;
  property: string;
  datatype?: string;
  internationalization?: boolean;
  model?: string;
}

/** The strategy by which the `article:appointment` field is kept */
const CALENDAR_STRATEGY = 'tickets:calendar';
/** The model, and strategy, of the fields shown only for articles sold by it */
const GROUP_CALENDAR = 'group:tickets:calendar';

/** The fields kept for an article whose asset is sold by `strategy`: `article:appointment` only for a calendar ticket */
export function keptFields(fields: ArticleAttributeField[], strategy: string): ArticleAttributeField[] {
  return strategy === CALENDAR_STRATEGY ? fields : fields.filter(field => field.key !== 'article:appointment');
}

/** The kept fields shown: one whose model is `group:tickets:calendar` only for an article sold by that strategy */
export function shownFields(fields: ArticleAttributeField[], strategy: string): ArticleAttributeField[] {
  return fields.filter(field => field.model !== GROUP_CALENDAR || strategy === GROUP_CALENDAR);
}

/**
 * The Attributes tab: the attribute fields the project configures for articles, as switches and inputs holding the
 * article's values, and saving them. Which fields show depends on how the article's asset is sold; every field is off
 * for a training.
 */
@Component({
  selector: 'app-article-attributes',
  templateUrl: './article-attributes.component.html',
  styleUrl: './article-attributes.component.scss',
  imports: [
    CardComponent,
    ReactiveFormsModule,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    SlideToggleComponent,
    ButtonComponent,
    PromiseButtonDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticleAttributesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly assets = inject(AssetsService);
  private readonly configuration = inject(ConfigurationService);
  private readonly channels = inject(ChannelService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);
  private readonly language = this.juicebox.getLanguage();

  protected readonly article = signal<Article | null>(null);
  /** The fields kept, saved also where they are not shown */
  private readonly fields = signal<ArticleAttributeField[]>([]);
  /** The fields shown, each with its label */
  protected readonly shown = signal<Array<{field: ArticleAttributeField; label: string; type: string}>>([]);
  protected readonly form = signal<FormGroup<Record<string, FormControl<unknown>>> | null>(null);
  protected readonly savePromise = signal<Promise<void> | null>(null);
  /** `update` access to the article's channel (always where channel access is not set), read when the article is read */
  private readonly channelUpdate = signal(false);
  /** Off without channel access to `update` in the article's channel, where channel access is set */
  protected readonly saveDisabled = computed(() => !this.channelUpdate());

  async ngOnInit(): Promise<void> {
    const id = articleIdOf(this.route);
    if (!id) return;
    const result = await this.articles.get(id);
    if (!result?.success || !result.payload) return;
    const article = result.payload;
    const strategy = await this.assetStrategy(article);
    const configured = await this.configuration.getBySchema('juicecommerce:article:attribute');
    const fields = keptFields(configured?.success ? configured.payload ?? [] : [], strategy);

    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.autoLanguage.transform(article.name),
      link: ARTICLES_URL,
    });

    this.fields.set(fields);
    this.shown.set(shownFields(fields, strategy).map(field => ({
      field,
      label: this.i18n.transform(field.name) + ':',
      type: field.datatype || 'text',
    })));
    this.form.set(this.buildForm(article, fields));
    this.article.set(article);
    this.channelUpdate.set(this.channels.isChannelAllowed(article?.attributes?.['channel'], 'update'));
  }

  /** Switching `appointment` on also switches `personalisation` on; `personalisation` off switches `appointment` off */
  protected onSwitch(property: string, value: boolean): void {
    const controls = this.form()?.controls;
    if (!controls) return;
    if (property === 'appointment' && value) {
      controls['personalisation']?.setValue(true);
    } else if (property === 'personalisation' && !value && controls['appointment']?.value) {
      controls['appointment'].setValue(false);
    }
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  /**
   * Every kept field's value; a field with `internationalization` with all its languages, its text in the admin's
   * language replaced. A training's fields are off: only those with `internationalization` go, as stored.
   */
  private async store(): Promise<void> {
    const article = this.article();
    const form = this.form();
    if (!article || !form) return;
    // A training's fields are off and not sent
    const values: Record<string, unknown> = article.type === 'training' ? {} : form.getRawValue();
    const data: Record<string, unknown> = {...values};
    for (const field of this.fields()) {
      if (!field.internationalization) continue;
      const stored = article.attributes?.[field.property];
      const texts = stored && typeof stored === 'object' ? {...stored} : {};
      if (field.property in values) texts[this.language] = values[field.property];
      data[field.property] = texts;
    }
    const result = await this.articles.updateAttributes(article._id, data);
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.i18n.transform(result?.error));
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('attributes_updated'));
  }

  /** The key of the strategy by which the asset of the article's first stock is sold; "" without one */
  private async assetStrategy(article: Article): Promise<string> {
    const assetId = article.stocks?.[0]?.attributes?.['asset'];
    if (!assetId) return '';
    const asset = await this.assets.get<LedgerAsset>(assetId);
    return asset?.payload?.strategy?.key ?? '';
  }

  /** One control per kept field with the article's value, in the admin's language for one kept per language */
  private buildForm(article: Article, fields: ArticleAttributeField[]): FormGroup<Record<string, FormControl<unknown>>> {
    const form = new FormGroup<Record<string, FormControl<unknown>>>({});
    const attributes = article.attributes ?? {};
    for (const field of fields) {
      const has = Object.prototype.hasOwnProperty.call(attributes, field.property);
      const stored = has ? attributes[field.property] : undefined;
      const value = !has ? '' : field.internationalization ? stored?.[this.language] : stored;
      form.addControl(field.property, new FormControl<unknown>({value, disabled: article.type === 'training'}));
    }
    return form;
  }
}
