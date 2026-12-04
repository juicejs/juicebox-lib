import {HttpResponse} from '@angular/common/http';
import {HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {Observable} from 'rxjs';
import {provideJuicebarTesting, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {Juice} from '../../../../shared/services/juice.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {BillboardEditorImageService} from './billboard-editor-image.service';

describe('BillboardEditorImageService', () => {
  function setup() {
    TestBed.configureTestingModule({providers: [...provideJuicebarTesting()]});
    signInTestUser();
    const juice = TestBed.inject(Juice);
    juice.setEndPoint('https://api.example');
    vi.spyOn(juice, 'getToken').mockReturnValue('token-1');
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const label = (key: string) => TestBed.runInInjectionContext(() => new BillboardsTranslationPipe()).transform(key);
    const service = TestBed.inject(BillboardEditorImageService);
    const http = TestBed.inject(HttpTestingController);
    const file = new File(['x'], 'photo.png', {type: 'image/png'});
    return {service, http, toast, label, file};
  }

  function upload(service: BillboardEditorImageService, file: File, billboardId: string | null) {
    const events: unknown[] = [];
    const config = service.editorConfig(() => billboardId);
    (config.upload!(file) as Observable<unknown>).subscribe(event => events.push(event));
    return events;
  }

  it('posts the image to the billboard\'s route as the form field `upload` with the admin\'s token, and puts it in', () => {
    const {service, http, toast, label, file} = setup();
    const events = upload(service, file, 'b1');
    const request = http.expectOne('https://api.example/juicebox/billboards/upload-image/b1');
    expect(request.request.method).toBe('POST');
    expect((request.request.body as FormData).get('upload')).toBe(file);
    expect(request.request.headers.get('juice-token')).toBe('token-1');
    request.flush({uploaded: true, url: 'files/billboards/photo.png'});
    expect(toast).toHaveBeenCalledWith('success', label('image_uploaded'));
    expect((events[0] as HttpResponse<{imageUrl: string}>).body).toEqual({imageUrl: 'https://api.example/files/billboards/photo.png'});
  });

  it('a refused upload shows the answer\'s error and puts nothing in; a failed call says nothing', () => {
    const {service, http, toast, file} = setup();
    const refused = upload(service, file, 'b1');
    http.expectOne('https://api.example/juicebox/billboards/upload-image/b1').flush({uploaded: false, error: {message: 'Too big'}});
    expect(toast).toHaveBeenCalledWith('error', 'Too big');
    expect(refused).toEqual([]);
    toast.mockClear();
    const failed = upload(service, file, 'b1');
    http.expectOne('https://api.example/juicebox/billboards/upload-image/b1').error(new ProgressEvent('offline'));
    expect(toast).not.toHaveBeenCalled();
    expect(failed).toEqual([]);
  });

  it('before the billboard is read, an image is neither uploaded nor put in', () => {
    const {service, http, file} = setup();
    const events = upload(service, file, null);
    http.expectNone(() => true);
    expect(events).toEqual([]);
  });

  it('each editor uploads for itself: another editor\'s setup does not use the billboard\'s route', () => {
    const {service, http, file} = setup();
    service.editorConfig(() => 'b1');
    upload(service, file, 'b2');
    http.expectOne('https://api.example/juicebox/billboards/upload-image/b2');
    http.verify();
  });
});
