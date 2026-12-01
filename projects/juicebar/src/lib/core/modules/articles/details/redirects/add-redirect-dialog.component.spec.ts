import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {Juice} from '../../../../shared/services/juice.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {AddRedirectDialogComponent} from './add-redirect-dialog.component';
import {RedirectDialogData} from './redirects-shared';

const STORED_IMAGE = {_id: 'm1', fullPath: 'media/articles.redirects/a1/rope.png'};

describe('AddRedirectDialogComponent', () => {
  async function setup(options: {
    data?: Partial<RedirectDialogData>;
    stored?: unknown;
    saved?: unknown;
    access?: unknown;
  } = {}) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddRedirectDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {
          article: {_id: 'a1', name: {de_DE: 'Seil'}, active: true, attributes: {channel: 'ch1', redirects: []}},
          lang: 'de_DE',
          ...options.data,
        }},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    if (options.access) juicebox.setUser({...juicebox.getUser(), attributes: {channelAccess: options.access}});
    const store = vi.spyOn(TestBed.inject(Juice), 'request').mockImplementation(async () =>
      options.stored instanceof Error ? Promise.reject(options.stored) : options.stored ?? {success: true, payload: STORED_IMAGE});
    const updateAttributes = vi.spyOn(TestBed.inject(ArticlesService), 'updateAttributes')
      .mockResolvedValue((options.saved ?? {success: true}) as any);
    vi.spyOn(juicebox, 'showToast').mockReturnValue({dismissed: {emit: vi.fn()}} as any);
    const fixture = TestBed.createComponent(AddRedirectDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const label = (key: string) => String(TestBed.inject(ArticlesTranslationPipe).transform(key));
    const button = (key: string) => [...element.querySelectorAll<HTMLButtonElement>('button')]
      .find(item => item.textContent!.trim() === label(key))!;
    const type = async (index: number, value: string) => {
      const input = element.querySelectorAll<HTMLInputElement>('.redirect-fields input')[index];
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    const file = new File(['png'], 'rope.png', {type: 'image/png'});
    const fill = async () => {
      await component.pick(file);
      await type(0, 'Seile');
      await type(1, '/seile');
    };
    return {fixture, element, component, close, store, updateAttributes, label, button, type, fill, file};
  }

  it('shows the language and the new tile\'s number', async () => {
    const {element, label} = await setup({data: {article: {_id: 'a1', attributes: {redirects: [{}, {}]}}}});
    expect(element.querySelector('app-dialog-title')!.textContent).toContain(`${label('add_redirect')} - [ ${label('de_DE')} ]`);
    expect(element.textContent).toContain(`${label('add_tile')} 3`);
  });

  it('has Add on only with an image, a title and a URL', async () => {
    const {button, component, type, file, fixture} = await setup();
    expect(button('add').disabled).toBe(true);
    await type(0, 'Seile');
    await type(1, '/seile');
    expect(button('add').disabled).toBe(true);
    await component.pick(file);
    await settle(fixture);
    expect(button('add').disabled).toBe(false);
    component.removeImage();
    await settle(fixture);
    expect(button('add').disabled).toBe(true);
  });

  it('keeps Add off without update access to the article\'s channel', async () => {
    const {button, fill, fixture} = await setup({access: [{key: 'ch1', permissions: {read: true}}]});
    await fill();
    await settle(fixture);
    expect(button('add').disabled).toBe(true);
  });

  it('uploads the image to articles.redirects, adds the tile in the language and closes once stored', async () => {
    const {component, fill, store, updateAttributes, close, file} = await setup();
    await fill();
    await component.add();
    expect(store).toHaveBeenCalledWith('media', 'store', ['articles.redirects', 'a1', {
      key: 'image', mediaType: 'image/png', alt_text: {}, title: {de_DE: 'rope.png'}, file: 'rope.png',
    }], file);
    expect(updateAttributes).toHaveBeenCalledWith('a1', {channel: 'ch1', redirects: [
      {url: {de_DE: '/seile'}, title: {de_DE: 'Seile'}, image: STORED_IMAGE, imageName: 'rope.png'},
    ]});
    expect(close).toHaveBeenCalledWith({success: true});
  });

  it('closes with the backend\'s error, or "Something went wrong." for a refused image, and a failed call\'s message', async () => {
    const refused = await setup({saved: {success: false, error: 'articles:role'}});
    await refused.fill();
    await refused.component.add();
    expect(refused.close).toHaveBeenCalledWith({success: false, error: 'articles:role'});

    TestBed.resetTestingModule();
    const image = await setup({stored: {success: false, error: 'too_big'}});
    await image.fill();
    await image.component.add();
    expect(image.updateAttributes).not.toHaveBeenCalled();
    expect(image.close).toHaveBeenCalledWith({success: false, error: image.label('redirect_failed')});

    TestBed.resetTestingModule();
    const failed = await setup({stored: new Error('Http failure')});
    await failed.fill();
    await failed.component.add();
    expect(failed.close).toHaveBeenCalledWith({success: false, error: 'Http failure'});
  });

});
