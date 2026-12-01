import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {
  ButtonComponent,
  CardComponent,
  ErrorComponent,
  FormFieldComponent,
  InputDirective,
  LabelComponent,
  SlideToggleComponent,
} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {AutoLanguagePipe} from '../../../../shared/pipes/auto-language.pipe';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ARTICLES_URL, articleIdOf, grossOf, loadVatRates, netOf, vatValueOf} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';

/**
 * The Hardticket tab, for projects without `CSconfig`: whether the article is sent as a printed ticket, and its
 * shipping fee as a gross and a net amount, each worked out from the other at the VAT rate of the article's first
 * price. "Save" stores the switch and the net fee in the article's attributes.
 */
@Component({
  selector: 'app-article-hardticket',
  templateUrl: './article-hardticket.component.html',
  styleUrl: './article-hardticket.component.scss',
  imports: [
    CardComponent,
    ReactiveFormsModule,
    SlideToggleComponent,
    FormFieldComponent,
    LabelComponent,
    InputDirective,
    ErrorComponent,
    ButtonComponent,
    PromiseButtonDirective,
    ArticlesTranslationPipe,
  ],
  providers: [ArticlesTranslationPipe],
})
export class ArticleHardticketComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly articles = inject(ArticlesService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(ArticlesTranslationPipe);
  private readonly destroyRef = inject(DestroyRef);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  private readonly articleId = articleIdOf(this.route);
  /** The rate of the article's first price's VAT; none for an article without prices or an unknown VAT */
  private rate: number | undefined;
  protected readonly form = new FormGroup({
    hardticket: new FormControl<boolean | undefined>(undefined),
    gross: new FormControl<number | null>(null),
    net: new FormControl<number | null>(null),
  });
  protected readonly loaded = signal(false);
  /** The switch is on: the fee shows, and both amounts are required */
  protected readonly switchedOn = signal(false);
  protected readonly savePromise = signal<Promise<void> | null>(null);

  async ngOnInit(): Promise<void> {
    if (!this.articleId) return;
    const [result, rates] = await Promise.all([this.articles.get(this.articleId), loadVatRates(this.configuration)]);
    if (!result?.success || !result.payload) return;
    const article = result.payload;
    // The old tab left the breadcrumb of the tab before; every screen of the library shows its own
    this.juicebox.navigationEvent({
      location: this.i18n.transform('articles'),
      subject: this.autoLanguage.transform(article.name),
      link: ARTICLES_URL,
    });
    const attributes = article.attributes ?? {};
    this.rate = vatValueOf(rates, article.prices?.[0]?.vat);
    this.form.patchValue({hardticket: attributes['hardticket'], net: attributes['shipping'] ?? null});
    if ('shipping' in attributes) this.workOutGross(attributes['shipping']);
    this.applySwitch(!!attributes['hardticket']);
    this.form.controls.hardticket.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(on => this.applySwitch(!!on));
    this.loaded.set(true);
  }

  /** A gross fee typed works out the net one; an empty or zero amount works out nothing */
  protected grossTyped(text: string): void {
    const gross = parseFloat(text);
    if (!gross || this.rate === undefined) return;
    this.form.controls.net.setValue(netOf(gross, this.rate));
  }

  /** A net fee typed works out the gross one; an empty or zero amount works out nothing */
  protected netTyped(text: string): void {
    const net = parseFloat(text);
    if (net) this.workOutGross(net);
  }

  protected save(): void {
    this.savePromise.set(this.store());
  }

  private workOutGross(net: number): void {
    if (this.rate === undefined) return;
    this.form.controls.gross.setValue(grossOf(net, this.rate));
  }

  /** Both amounts are required while the switch is on */
  private applySwitch(on: boolean): void {
    this.switchedOn.set(on);
    for (const control of [this.form.controls.gross, this.form.controls.net]) {
      if (on) control.addValidators(Validators.required);
      else control.removeValidators(Validators.required);
      control.updateValueAndValidity();
    }
  }

  /** The switch and the net fee, whether the switch is on or off */
  private async store(): Promise<void> {
    if (!this.articleId) return;
    const {hardticket, net} = this.form.getRawValue();
    const result = await this.articles.updateAttributes(this.articleId, {hardticket, shipping: net});
    if (!result?.success) {
      this.juicebox.showToast('error', this.i18n.transform('error_while_saving_article_attributes'), this.i18n.transform('hardticket_error'));
      return;
    }
    this.juicebox.showToast('success', this.i18n.transform('hardticket_saved'));
  }
}
