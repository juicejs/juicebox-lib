import {Component, computed, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute} from '@angular/router';
import {AngularEditorConfig} from '@kolkov/angular-editor';
import {ButtonComponent, DialogService, IconComponent, RichTextEditorComponent} from '../../../../../ui-components';
import {PromiseButtonDirective} from '../../../../shared/directives/PromiseButton';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Result} from '../../../../shared/types/Result';
import {textInLanguage} from '../../../offers/offers-shared';
import {billboardIdOf, BILLBOARDS_URL} from '../../billboards-shared';
import {BillboardsService} from '../../billboards.service';
import {Billboard, BillboardOpeningTime} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {BillboardEditorImageService} from '../content/billboard-editor-image.service';
import {AddOpeningTimeDialogComponent, OpeningTimeDialogData} from './add-opening-time-dialog.component';
import {OpeningTimes, openingTimesOf, WEEKDAYS} from './opening-times';

/** How long the additional text may be, counted as HTML */
export const ADDITIONAL_TEXT_MAX = 400;
/** How long after the click "Save" sends the additional text, as the old page waited */
const SAVE_DELAY_MS = 300;

/**
 * A billboard's opening times, on the Content tab's "Opening Times" sub-tab and at their own address: its times per
 * weekday, each added, changed or removed at once, and under them its additional opening times text in the admin's
 * language with its own "Save". Nothing checks a permission. Only on the Content tab does a text not saved count for
 * the question on leaving (the tab asks `hasUnsavedChanges`); the page's own address never asks.
 */
@Component({
  selector: 'app-billboard-opening-times',
  templateUrl: './billboard-opening-times.component.html',
  styleUrl: './billboard-opening-times.component.scss',
  imports: [
    FormsModule,
    RichTextEditorComponent,
    ButtonComponent,
    IconComponent,
    PromiseButtonDirective,
    BillboardsTranslationPipe,
  ],
  providers: [BillboardsTranslationPipe],
})
export class BillboardOpeningTimesComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly billboards = inject(BillboardsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly dialog = inject(DialogService);
  private readonly images = inject(BillboardEditorImageService);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly language = this.juicebox.getLanguage();
  /** The billboard of the address */
  private readonly billboardId = billboardIdOf(this.route);

  /** The id of the billboard as read; the editor uploads its images only once it is read */
  private readonly readId = signal<string | null>(null);
  protected readonly editorConfig: AngularEditorConfig = this.images.editorConfig(() => this.readId());
  /** The times per weekday, as last read and with the removed ones taken off */
  private readonly times = signal<OpeningTimes>(openingTimesOf(null));
  protected readonly days = computed(() => {
    const times = this.times();
    return WEEKDAYS.map(day => ({key: day, label: String(this.i18n.transform(day)), times: times[day]}));
  });
  /** While a time is being removed, every pencil and bin spins and is off */
  private readonly removals = signal(0);
  protected readonly removing = computed(() => this.removals() > 0);

  /** The editor shows once the backend has answered the read of the billboard */
  protected readonly answered = signal(false);
  /** The additional text in the admin's language; none where the billboard has none and it was not changed */
  protected readonly text = signal<string | null>(null);
  /** The text as read, then as last saved with the backend's acceptance */
  private readonly savedText = signal<string | null>(null);
  protected readonly tooLong = computed(() => (this.text() ?? '').length > ADDITIONAL_TEXT_MAX);
  protected readonly savePromise = signal<Promise<void> | null>(null);

  /** Counts the readings, so a slower older answer can't replace a newer one */
  private request = 0;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  /**
   * Reads the billboard: its times, its additional text in the admin's language and the breadcrumb. The editor shows
   * once the backend has answered, also where the billboard could not be read.
   */
  async ngOnInit(): Promise<void> {
    if (!this.billboardId) return;
    const request = ++this.request;
    // A refused or failed read (a 500, a 401) counts as a billboard that could not be read: the editor still shows
    const result: Result<Billboard> | null = await this.billboards.get(this.billboardId).catch(() => null);
    if (this.destroyed) return;
    const billboard = billboardOf(result);
    // A reading started since (a dialog closed meanwhile) lists the times in its place
    if (request === this.request) this.list(billboard);
    const text = billboard?.attributes?.additionalTimesText?.[this.language] ?? null;
    this.text.set(text);
    this.savedText.set(text);
    this.answered.set(true);
    if (!billboard) return;
    this.juicebox.navigationEvent({
      location: this.i18n.transform('billboards'),
      subject: textInLanguage(billboard.title, this.language),
      link: BILLBOARDS_URL,
    });
  }

  /** On the Content tab, for its question on leaving: the additional text changed since it was read or last saved */
  hasUnsavedChanges(): boolean {
    return (this.text() ?? '') !== (this.savedText() ?? '');
  }

  /**
   * "Add" under a day, or a time's pencil: the dialog "Add Time - <day>" or "Edit Time - <day>". However it closes,
   * the billboard is read again.
   */
  openTime(weekday: string, time?: BillboardOpeningTime): void {
    if (!this.billboardId) return;
    const data: OpeningTimeDialogData = {billboardId: this.billboardId, weekday, time};
    this.dialog.open<AddOpeningTimeDialogComponent, OpeningTimeDialogData, boolean>(AddOpeningTimeDialogComponent, {data})
      .closed.subscribe(() => void this.read());
  }

  /**
   * The bin: sends the time as listed, without a question, and takes it off the day once the backend has answered,
   * whatever it answered. No notice; the billboard is not read again.
   */
  async removeTime(weekday: string, time: BillboardOpeningTime): Promise<void> {
    if (!this.billboardId) return;
    this.removals.update(count => count + 1);
    try {
      await this.billboards.manageOpeningTimes(this.billboardId, {removeTime: time, weekday}).catch(() => null);
    } finally {
      this.removals.update(count => count - 1);
    }
    this.times.update(times => ({...times, [weekday]: (times[weekday] ?? []).filter(listed => listed !== time)}));
  }

  /** "Save" sends nothing while the text is too long; otherwise it sends it 0.3 seconds later */
  saveText(): void {
    if (this.tooLong() || !this.billboardId) return;
    this.savePromise.set(this.storeText(this.billboardId));
  }

  /** "Success" where the backend accepted it, nothing otherwise; the page is not read again */
  private async storeText(billboardId: string): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, SAVE_DELAY_MS));
    const text = this.text();
    const answer = await this.billboards
      .updateBillboard(billboardId, {[`attributes.additionalTimesText.${this.language}`]: text})
      .catch(() => null);
    if (!answer?.success) return;
    this.juicebox.showToast('success', this.i18n.transform('success'));
    this.savedText.set(text);
  }

  /** Reads the billboard again for its times; where it cannot be read, the times stay as they are */
  private async read(): Promise<void> {
    if (!this.billboardId) return;
    const request = ++this.request;
    const result = await this.billboards.get(this.billboardId).catch(() => null);
    if (request !== this.request || this.destroyed) return;
    this.list(billboardOf(result));
  }

  /** The billboard's times, and its id for the editor's images; nothing changes where it could not be read */
  private list(billboard: Billboard | null): void {
    if (!billboard) return;
    this.readId.set(billboard._id);
    this.times.set(openingTimesOf(billboard));
  }
}

/** The billboard the backend answered; null where it could not be read */
function billboardOf(result: Result<Billboard> | null | false | undefined): Billboard | null {
  return result && result.success && result.payload?._id ? result.payload : null;
}
