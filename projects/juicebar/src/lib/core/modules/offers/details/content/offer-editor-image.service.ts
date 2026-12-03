import {HttpClient, HttpHeaders, HttpResponse} from '@angular/common/http';
import {inject, Injectable} from '@angular/core';
import {AngularEditorConfig, UploadResponse} from '@kolkov/angular-editor';
import {catchError, EMPTY, Observable, of, switchMap} from 'rxjs';
import {Juice} from '../../../../shared/services/juice.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {EditorImageUpload} from './offer-content.types';

/** The old admin's editor setup (its ANGULAR_EDITOR_CONFIG), with the lib's cleaning on: what is written is kept as HTML without what could run code */
export const OFFER_EDITOR_CONFIG: AngularEditorConfig = {
  editable: true,
  spellcheck: true,
  enableToolbar: true,
  showToolbar: true,
  defaultParagraphSeparator: '',
  fonts: [
    {class: 'arial', name: 'Arial'},
    {class: 'times-new-roman', name: 'Times New Roman'},
    {class: 'calibri', name: 'Calibri'},
    {class: 'comic-sans-ms', name: 'Comic Sans MS'},
  ],
  customClasses: [
    {name: 'quote', class: 'quote'},
    {name: 'redText', class: 'redText'},
    {name: 'titleText', class: 'titleText', tag: 'h1'},
  ],
  // The editor's cleaning stays on (the old admin turned it off): scripts, event attributes and `javascript:` links go, styles stay
  sanitize: true,
  toolbarPosition: 'top',
};

/**
 * The images put into an offer's texts (Content, and the Attributes tab's `html` fields), uploaded to the offer's own
 * editor image route as the old admin's `ImageUploadService` did.
 */
@Injectable({providedIn: 'root'})
export class OfferEditorImageService {
  private readonly http = inject(HttpClient);
  private readonly juice = inject(Juice);
  private readonly juicebox = inject(JuiceboxService);
  private readonly i18n = new OffersTranslationPipe();

  /** The editor setup, its image button uploading to the offer's editor image route */
  editorConfig(offerId: string): AngularEditorConfig {
    return {...OFFER_EDITOR_CONFIG, upload: (file: File) => this.uploadImage(file, offerId)};
  }

  /**
   * Sends the image to `/juicebox/offers/upload-image/<offerId>` as the form field `upload`, with the admin's token.
   * Uploaded, "Image uploaded" shows and the editor puts the image in at the backend's address, "/" and the answer's
   * `url`; refused, the answer's `error.message` shows and nothing is put in. A failed call puts nothing in and says nothing.
   */
  uploadImage(file: File, offerId: string): Observable<HttpResponse<UploadResponse>> {
    const data = new FormData();
    data.append('upload', file);
    const headers = new HttpHeaders({'juice-token': this.juice.getToken() ?? ''});
    const url = this.juicebox.getEndPoint() + '/juicebox/offers/upload-image/' + offerId;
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
