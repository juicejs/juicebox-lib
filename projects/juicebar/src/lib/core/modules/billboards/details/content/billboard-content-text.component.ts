import {Component, DestroyRef, inject, input, OnInit, signal, viewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {AngularEditorConfig} from '@kolkov/angular-editor';
import {ButtonComponent, RichTextEditorComponent} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {textInLanguage} from '../../../offers/offers-shared';
import {billboardIdOf, BILLBOARDS_URL} from '../../billboards-shared';
import {BillboardsService} from '../../billboards.service';
import {LanguageTexts} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {BillboardOpeningTimesComponent} from '../opening-times/billboard-opening-times.component';
import {BillboardContentField} from './billboard-content.types';
import {BillboardEditorImageService} from './billboard-editor-image.service';

/** How long after the click "Save" sends the text, as the old sub-tab waited */
const SAVE_DELAY_MS = 300;

/** A text kept per language; anything else as no text yet */
function perLanguage(texts: unknown): LanguageTexts {
  return texts && typeof texts === 'object' ? {...texts as LanguageTexts} : {};
}

/**
 * One sub-tab of the billboard's Content tab. It reads the billboard as it opens and sets the breadcrumb. On "Opening
 * Times" it shows the billboard's opening times; on the others one of the billboard's texts in the admin's language, in
 * a rich text editor whose images go to the billboard's editor image route, with its own "Save". Where the billboard
 * cannot be read, the editor stays empty and "Save" sends nothing.
 */
@Component({
  selector: 'app-billboard-content-text',
  templateUrl: './billboard-content-text.component.html',
  styleUrl: './billboard-content-text.component.scss',
  imports: [
    FormsModule,
    RichTextEditorComponent,
    ButtonComponent,
    PromiseButtonDirective,
    BillboardOpeningTimesComponent,
    BillboardsTranslationPipe,
  ],
  providers: [BillboardsTranslationPipe],
})
export class BillboardContentTextComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly billboards = inject(BillboardsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly images = inject(BillboardEditorImageService);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly language = this.juicebox.getLanguage();

  /** The billboard's field the sub-tab shows: `openingTimes`, or the text in `attributes.<field>` */
  readonly field = input.required<BillboardContentField>();

  /** The id of the billboard as read; none until it is read, or where it cannot be */
  private readonly readId = signal<string | null>(null);
  /** The editor's own setup: images go to the billboard's editor image route once the billboard is read */
  protected readonly editorConfig: AngularEditorConfig = this.images.editorConfig(() => this.readId());
  /** The editor's text in the admin's language */
  protected readonly text = signal('');
  /** The text as read, then as last saved with the backend's acceptance: leaving with another text asks first */
  private readonly savedText = signal('');
  protected readonly savePromise = signal<Promise<void> | null>(null);
  /** The opening times, on "Opening Times" */
  private readonly openingTimes = viewChild(BillboardOpeningTimesComponent);

  /** The field's texts in every language, as read and saved since */
  private texts: LanguageTexts = {};
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    const id = billboardIdOf(this.route);
    if (!id) return;
    const result = await this.billboards.get(id).catch(() => null);
    const billboard = result?.success ? result.payload : null;
    if (!billboard?._id || this.destroyed) return;
    const field = this.field();
    if (field !== 'openingTimes') {
      this.texts = perLanguage(billboard.attributes?.[field]);
      const text = this.texts[this.language] ?? '';
      this.text.set(text);
      this.savedText.set(text);
    }
    this.readId.set(billboard._id);
    this.juicebox.navigationEvent({
      location: this.i18n.transform('billboards'),
      subject: textInLanguage(billboard.title, this.language),
      link: BILLBOARDS_URL,
    });
  }

  /** For the Content tab's question on leaving: this text, or on "Opening Times" the additional text, not saved */
  hasUnsavedChanges(): boolean {
    if (this.field() === 'openingTimes') return !!this.openingTimes()?.hasUnsavedChanges();
    return this.text() !== this.savedText();
  }

  /** "Save": the field's texts in every language, the admin's language's as the editor holds it, changed or not */
  save(): void {
    if (!this.readId()) return;
    this.savePromise.set(this.store());
  }

  /** 0.3 seconds after the click; no notice and nothing read again, whatever the backend answers */
  private async store(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, SAVE_DELAY_MS));
    const id = this.readId();
    if (!id) return;
    const text = this.text();
    const texts = {...this.texts, [this.language]: text};
    const answer = await this.billboards.updateBillboard(id, {[`attributes.${this.field()}`]: texts}).catch(() => null);
    // Only a save the backend accepted counts: after a refusal, leaving still asks
    if (answer?.success) {
      this.texts = texts;
      this.savedText.set(text);
    }
  }
}
