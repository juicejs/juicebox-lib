import {Component, DestroyRef, forwardRef, inject, OnInit, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule} from '@angular/forms';
import {FormFieldComponent, InputDirective, LabelComponent, SlideToggleComponent} from '../../../../../ui-components';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {loadArticlesOptions} from '../../../articles/articles-shared';
import {Article, ArticleLedgerAsset} from '../../../articles/articles.types';
import {ArticleAttributeField, keptFields} from '../../../articles/details/attributes/article-attributes.component';
import {ArticlesTranslationPipe} from '../../../articles/i18n/articles.translation';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT, ArticleDialogTab} from '../article-dialog-tab';
import {ZohoService} from './zoho.service';

/** The field that, with `checkZoho`, shows whether Zoho knows the article */
const ZOHO_SYNC = 'zoho_sync';

/** A field shown, with its label and its input's type */
interface ShownField {
  field: ArticleAttributeField;
  label: string;
  type: string;
}

/**
 * The Attribute tab of "Edit article": the attribute fields the project configures for articles, as switches and
 * inputs with the article's values; `article:appointment` only for an article whose asset is sold by
 * `tickets:calendar`. With `checkZoho`, a configured `zoho_sync` field shows whether Zoho knows the article. The
 * dialog's "Save" stores the fields through the offers service and merges them into the dialog's article.
 */
@Component({
  selector: 'app-offer-article-attributes',
  templateUrl: './offer-article-attributes.component.html',
  styleUrl: './offer-article-attributes.component.scss',
  imports: [ReactiveFormsModule, FormFieldComponent, LabelComponent, InputDirective, SlideToggleComponent],
  providers: [
    OffersTranslationPipe,
    ArticlesTranslationPipe,
    {provide: ArticleDialogTab, useExisting: forwardRef(() => OfferArticleAttributesComponent)},
  ],
})
export class OfferArticleAttributesComponent implements ArticleDialogTab, OnInit {
  private readonly context = inject(ARTICLE_DIALOG_CONTEXT);
  private readonly offers = inject(OffersService);
  private readonly assets = inject(AssetsService);
  private readonly zoho = inject(ZohoService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(OffersTranslationPipe);
  /** The backend's errors are the articles module's labels */
  private readonly articlesI18n = inject(ArticlesTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  protected readonly shown = signal<ShownField[]>([]);
  protected readonly form = signal<FormGroup<Record<string, FormControl<unknown>>> | null>(null);
  private articleId: string | null = null;
  /** The fields kept for the article, saved */
  private fields: ArticleAttributeField[] = [];
  /** With `checkZoho`, the `zoho_sync` field shows Zoho's answer and is not sent */
  private zohoChecked = false;

  constructor() {
    // What is typed stays on the dialog's article for the other tabs
    inject(DestroyRef).onDestroy(() => this.keepTyped());
  }

  async ngOnInit(): Promise<void> {
    const article = this.context.article();
    if (!article) return;
    this.articleId = article._id;
    const strategy = await this.assetStrategy(article);
    const configured = await this.configuration.getBySchema('juicecommerce:article:attribute').catch(() => null);
    const fields = keptFields(configured?.success ? configured.payload ?? [] : [], strategy);

    const form = this.buildForm(article, fields);
    const options = await loadArticlesOptions(this.configuration).catch(() => ({checkZoho: false}));
    if (options['checkZoho']) await this.checkZoho(article._id, form);

    this.fields = fields;
    this.shown.set(fields.map(field => ({
      field,
      label: this.i18n.transform(field.name) + ':',
      type: field.datatype || 'text',
    })));
    this.form.set(form);
  }

  /** Switching `appointment` on also switches `personalisation` on; `personalisation` off switches `appointment` off */
  protected onSwitch(property: string, value: boolean): void {
    const controls = this.form()?.controls;
    if (!controls) return;
    if (property === 'appointment' && value && controls['personalisation']) {
      controls['personalisation'].setValue(true);
      controls['personalisation'].markAsDirty();
    } else if (property === 'personalisation' && !value && controls['appointment']?.value) {
      controls['appointment'].setValue(false);
      controls['appointment'].markAsDirty();
    }
  }

  /**
   * The dialog's "Save": every field's value but a `zoho_sync` checked with Zoho, empty ones too; one with
   * `internationalization` with all its languages, the admin's replaced. The values are merged into the dialog's article.
   */
  async save(): Promise<void> {
    const form = this.form();
    if (!form || !this.articleId) return;
    const data = this.valuesOf(form, () => true);
    this.merge(data);
    const result = await this.offers.updateArticleAttributes(this.articleId, data).catch(() => null);
    if (result?.success) {
      this.juicebox.showToast('success', this.i18n.transform('success'), this.i18n.transform('article_attributes_updated'));
    } else {
      this.juicebox.showToast('error', this.i18n.transform('error'), this.articlesI18n.transform(result?.error));
    }
  }

  /** The key of the strategy by which the asset of the article's first stock is sold; "" without one */
  private async assetStrategy(article: Article): Promise<string> {
    const assetId = article.stocks?.[0]?.attributes?.['asset'];
    if (!assetId) return '';
    const asset = await this.assets.get<ArticleLedgerAsset>(assetId).catch(() => null);
    return asset?.payload?.strategy?.key ?? '';
  }

  /** One control per field with the article's value, in the admin's language for one kept per language; empty without */
  private buildForm(article: Article, fields: ArticleAttributeField[]): FormGroup<Record<string, FormControl<unknown>>> {
    const form = new FormGroup<Record<string, FormControl<unknown>>>({});
    const attributes = article.attributes ?? {};
    for (const field of fields) {
      const has = Object.prototype.hasOwnProperty.call(attributes, field.property);
      const stored = has ? attributes[field.property] : undefined;
      const value = !has ? '' : field.internationalization ? stored?.[this.language] ?? '' : stored;
      form.addControl(field.property, new FormControl<unknown>(value));
    }
    return form;
  }

  /** With `checkZoho`: a configured `zoho_sync` field shows whether Zoho knows the article, and can't be changed */
  private async checkZoho(articleId: string, form: FormGroup<Record<string, FormControl<unknown>>>): Promise<void> {
    const product = await this.zoho.searchCrmProduct(articleId).catch(() => null);
    const control = form.controls[ZOHO_SYNC];
    if (!control) return;
    this.zohoChecked = true;
    control.setValue(!!product);
    control.disable();
  }

  /** The values of the fields that `include` keeps, a field kept per language with all its languages */
  private valuesOf(form: FormGroup<Record<string, FormControl<unknown>>>,
                   include: (control: FormControl<unknown>) => boolean): Record<string, unknown> {
    const attributes = this.context.article()?.attributes ?? {};
    const data: Record<string, unknown> = {};
    for (const field of this.fields) {
      const control = form.controls[field.property];
      if (!control || !include(control) || (this.zohoChecked && field.property === ZOHO_SYNC)) continue;
      if (field.internationalization) {
        const stored = attributes[field.property];
        data[field.property] = {...(stored && typeof stored === 'object' ? stored : {}), [this.language]: control.value};
      } else {
        data[field.property] = control.value;
      }
    }
    return data;
  }

  /** The values go onto the dialog's article's attributes; its other attributes stay */
  private merge(data: Record<string, unknown>): void {
    if (!Object.keys(data).length) return;
    this.context.article.update(article => article && {...article, attributes: {...(article.attributes ?? {}), ...data}});
  }

  private keepTyped(): void {
    const form = this.form();
    if (form?.dirty) this.merge(this.valuesOf(form, control => control.dirty));
  }
}
