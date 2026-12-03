import {HttpResponse} from '@angular/common/http';
import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {Juice} from '../../../../shared/services/juice.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OfferEditorImageService} from './offer-editor-image.service';

describe('OfferEditorImageService', () => {
  function setup() {
    TestBed.configureTestingModule({providers: [...provideJuicebarTesting()]});
    signInTestUser();
    const juice = TestBed.inject(Juice);
    juice.setEndPoint('https://api.example');
    vi.spyOn(juice, 'getToken').mockReturnValue('token-1');
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const label = (key: string) => TestBed.runInInjectionContext(() => new OffersTranslationPipe()).transform(key);
    const events: unknown[] = [];
    const file = new File(['x'], 'photo.png', {type: 'image/png'});
    TestBed.inject(OfferEditorImageService).uploadImage(file, 'o1').subscribe(event => events.push(event));
    const request = TestBed.inject(HttpTestingController).expectOne('https://api.example/juicebox/offers/upload-image/o1');
    return {request, events, toast, label, file};
  }

  it('posts the image as the form field `upload` with the admin\'s token, and puts it in at the backend\'s address', () => {
    const {request, events, toast, label, file} = setup();
    expect(request.request.method).toBe('POST');
    expect((request.request.body as FormData).get('upload')).toBe(file);
    expect(request.request.headers.get('juice-token')).toBe('token-1');
    request.flush({uploaded: true, url: 'files/offers/photo.png'});
    expect(toast).toHaveBeenCalledWith('success', label('image_uploaded'));
    expect(events.length).toBe(1);
    expect(events[0]).toBeInstanceOf(HttpResponse);
    expect((events[0] as HttpResponse<{imageUrl: string}>).body).toEqual({imageUrl: 'https://api.example/files/offers/photo.png'});
  });

  it('a refused upload shows the answer\'s error and puts nothing in', () => {
    const {request, events, toast} = setup();
    request.flush({uploaded: false, error: {message: 'File too big'}});
    expect(toast).toHaveBeenCalledWith('error', 'File too big');
    expect(events).toEqual([]);
  });

  it('a failed call puts nothing in and says nothing', () => {
    const {request, events, toast} = setup();
    request.error(new ProgressEvent('offline'));
    expect(toast).not.toHaveBeenCalled();
    expect(events).toEqual([]);
  });
});
