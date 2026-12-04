import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {MediaComponent} from '../../../../shared/components/media/media.component';
import {MediaFile, MediaRecord, MediaUpdate} from '../../../../shared/components/media/media.types';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {billboardIdOf} from '../../billboards-shared';
import {BillboardsService} from '../../billboards.service';
import {Billboard} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {billboardCrumb, readBillboard} from '../details-tab/billboard-crumb';

/**
 * The Media tab: the billboard's files under the media collection `billboards`, in the shared media component. An
 * upload is added to the billboard, an edit saved on it and a removal taken off it; the billboard is read again after
 * an upload, and after an edit or a removal the backend accepted. Every change is sent at once: leaving never asks.
 */
@Component({
  selector: 'app-billboard-media',
  templateUrl: './billboard-media.component.html',
  styleUrl: './billboard-media.component.scss',
  imports: [MediaComponent],
  providers: [BillboardsTranslationPipe],
})
export class BillboardMediaComponent implements OnInit {
  /** The tab was closed: a late answer sets no breadcrumb on the page opened since */
  private destroyed = false;
  private readonly route = inject(ActivatedRoute);
  private readonly billboards = inject(BillboardsService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = inject(BillboardsTranslationPipe);

  protected readonly billboardId = billboardIdOf(this.route);
  /** The billboard's files; none where it cannot be read */
  protected readonly record = signal<MediaRecord | null>(null);
  /** Counts the readings of the billboard, so a slower older one can't replace a newer one */
  private request = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    const billboard = await this.reload();
    if (this.destroyed) return;
    // "Billboards" as the old tab wrote it, in every language
    this.juicebox.navigationEvent(billboardCrumb(billboard, this.juicebox.getLanguage(), this.label('billboards_as_written')));
  }

  /** "Image was added" where the backend accepted the file, its error otherwise; the billboard is read again either way */
  async mediaAdded(file: MediaFile): Promise<void> {
    if (!this.billboardId) return;
    const result = await this.billboards.addMedia(this.billboardId, file).catch(() => null);
    if (result?.success) {
      this.juicebox.showToast('success', this.label('image_was_added'));
    } else {
      this.showError(result?.error);
    }
    await this.reload();
  }

  /** Accepted, the billboard is read again without a notice; refused, the error shows and nothing is read again */
  async mediaRemoved(file: MediaFile): Promise<void> {
    if (!this.billboardId) return;
    const result = await this.billboards.removeMedia(this.billboardId, file).catch(() => null);
    if (!result?.success) {
      this.showError(result?.error);
      return;
    }
    await this.reload();
  }

  /** Accepted, "Media was updated" and the billboard is read again; refused, the backend's error as it is */
  async mediaUpdated({reference, data}: MediaUpdate): Promise<void> {
    if (!this.billboardId) return;
    const result = await this.billboards.updateMedia(this.billboardId, reference, data).catch(() => null);
    if (!result?.success) {
      this.juicebox.showToast('error', result?.error);
      return;
    }
    this.juicebox.showToast('success', this.label('media_was_updated'));
    await this.reload();
  }

  /** The answer's error as an error; "Error" where there is none */
  private showError(error: unknown): void {
    this.juicebox.showToast('error', error ? String(error) : this.label('error'));
  }

  private async reload(): Promise<Billboard | null> {
    if (!this.billboardId) return null;
    const request = ++this.request;
    const billboard = readBillboard(await this.billboards.get(this.billboardId, {}).catch(() => null));
    // The billboard keeps its files (typed loosely in `Billboard`)
    if (request === this.request) this.record.set(billboard ? {media: (billboard.media ?? []) as MediaFile[]} : null);
    return billboard;
  }

  private label(key: string): string {
    return String(this.i18n.transform(key));
  }
}
