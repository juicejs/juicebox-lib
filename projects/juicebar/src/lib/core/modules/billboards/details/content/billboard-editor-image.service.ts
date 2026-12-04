import {HttpClient, HttpHeaders, HttpResponse} from '@angular/common/http';
import {inject, Injectable} from '@angular/core';
import {AngularEditorConfig, UploadResponse} from '@kolkov/angular-editor';
import {catchError, EMPTY, Observable, of, switchMap} from 'rxjs';
import {Juice} from '../../../../shared/services/juice.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OFFER_EDITOR_CONFIG} from '../../../offers/details/content/offer-editor-image.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {EditorImageUpload} from './billboard-content.types';

/**
 * The old admin's editor setup (its ANGULAR_EDITOR_CONFIG, the same as the offers' editors have): toolbar on top, spell
 * checking, the four fonts and the styles `quote`, `redText` and `titleText`; kept as HTML without what could run code
 */
export const BILLBOARD_EDITOR_CONFIG: AngularEditorConfig = OFFER_EDITOR_CONFIG;

/**
 * The images put into a billboard's texts (the Content tab's editors and the additional opening times text), uploaded
 * to the billboard's own editor image route as the old admin's `ImageUploadService` did. Each editor gets its own
 * setup: no setting shared with other screens' editors is changed.
 */
@Injectable({providedIn: 'root'})
export class BillboardEditorImageService {
  private readonly http = inject(HttpClient);
  private readonly juice = inject(Juice);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = new BillboardsTranslationPipe();

  /**
   * An editor's own setup, its image button uploading to the editor image route of the billboard `billboardId()`
   * gives; while it gives none (the billboard is not read), an image is neither uploaded nor put in
   */
  editorConfig(billboardId: () => string | null): AngularEditorConfig {
    return {
      ...BILLBOARD_EDITOR_CONFIG,
      upload: (file: File) => {
        const id = billboardId();
        return id ? this.uploadImage(file, id) : EMPTY;
      },
    };
  }

  /**
   * Sends the image to `/juicebox/billboards/upload-image/<billboardId>` as the form field `upload`, with the admin's
   * token. Uploaded, "Image uploaded" shows and the editor puts the image in at the backend's address, "/" and the
   * answer's `url`; refused, the answer's `error.message` shows and nothing is put in. A failed call puts nothing in and
   * says nothing.
   */
  uploadImage(file: File, billboardId: string): Observable<HttpResponse<UploadResponse>> {
    const data = new FormData();
    data.append('upload', file);
    const headers = new HttpHeaders({'juice-token': this.juice.getToken() ?? ''});
    const url = this.juicebox.getEndPoint() + '/juicebox/billboards/upload-image/' + billboardId;
    return this.http.post<EditorImageUpload>(url, data, {headers}).pipe(
      catchError(() => EMPTY),
      switchMap(response => {
        if (!response?.uploaded) {
          if (response?.error) this.juicebox.showToast('error', response.error['message']);
          return EMPTY;
        }
        this.juicebox.showToast('success', this.i18n.transform('image_uploaded'));
        return of(new HttpResponse<UploadResponse>({body: {imageUrl: this.juicebox.getEndPoint() + '/' + response.url}}));
      }),
    );
  }
}
