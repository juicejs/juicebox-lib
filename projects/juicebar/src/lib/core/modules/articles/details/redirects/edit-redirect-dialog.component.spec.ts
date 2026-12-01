import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {Juice} from '../../../../shared/services/juice.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {EditRedirectDialogComponent} from './edit-redirect-dialog.component';
import {ArticleRedirect} from '../../articles.types';

const TILE: ArticleRedirect = {
  title: {de_DE: 'Seile', en_GB: 'Ropes'},
  url: {de_DE: '/seile', en_GB: '/ropes'},
  image: {_id: 'm1', fullPath: 'media/one.png'},
  imageName: 'one.png',
};
const OTHER: ArticleRedirect = {title: {de_DE: 'Ketten'}, url: {de_DE: '/ketten'}, image: {fullPath: 'media/two.png'}};

describe('EditRedirectDialogComponent', () => {
  async function setup(options: {stored?: unknown; saved?: unknown; access?: unknown} = {}) {
    const close = vi.fn();
    const backdropClick = new Subject<MouseEvent>();
    const keydownEvents = new Subject<KeyboardEvent>();
    TestBed.configureTestingModule({
      imports: [EditRedirectDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: DialogRef, useValue: {close, backdropClick, keydownEvents, disableClose: false}},
        {provide: DIALOG_DATA, useValue: {
          article: {_id: 'a1', attributes: {channel: 'ch1', redirects: [OTHER, TILE]}},
          lang: 'de_DE',
          redirect: {...TILE, index: 1},
        }},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    if (options.access) juicebox.setUser({...juicebox.getUser(), attributes: {channelAccess: options.access}});
    const store = vi.spyOn(TestBed.inject(Juice), 'request')
      .mockResolvedValue(options.stored ?? {success: true, payload: {_id: 'm2', fullPath: 'media/new.png'}});
    const updateAttributes = vi.spyOn(TestBed.inject(ArticlesService), 'updateAttributes')
      .mockResolvedValue((options.saved ?? {success: true}) as any);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue({dismissed: {emit: vi.fn()}} as any);
    const fixture = TestBed.createComponent(EditRedirectDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const label = (key: string) => String(TestBed.inject(ArticlesTranslationPipe).transform(key));
    const button = (key: string) => [...element.querySelectorAll<HTMLButtonElement>('button')]
      .find(item => item.textContent!.trim() === label(key))!;
    const input = (index: number) => element.querySelectorAll<HTMLInputElement>('.redirect-fields input')[index];
    const type = async (index: number, value: string) => {
      input(index).value = value;
      input(index).dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    return {fixture, element, component, close, store, updateAttributes, toast, label, button, input, type, backdropClick, keydownEvents};
  }

  it('shows the tile\'s number, image, title and URL in the language', async () => {
    const {element, input, label} = await setup();
    expect(element.textContent).toContain(`${label('edit_tile')} 2`);
    expect(element.querySelector<HTMLImageElement>('app-redirect-image img')!.getAttribute('src')).toBe('media/one.png');
    expect(input(0).value).toBe('Seile');
    expect(input(1).value).toBe('/seile');
  });

  it('frames an empty field and a removed image in red, with Update off', async () => {
    const {element, component, type, button, fixture} = await setup();
    await type(0, '');
    expect(element.querySelectorAll('app-form-field.missing')).toHaveLength(1);
    expect(button('update').disabled).toBe(true);
    await type(0, 'Seile');
    component.removeImage();
    await settle(fixture);
    expect(element.querySelector('.redirect-image.missing')).not.toBeNull();
    expect(button('update').disabled).toBe(true);
  });

  it('with the image as it was, changes the stored tile\'s title in the language and keeps its other languages', async () => {
    const {component, type, updateAttributes, store, close} = await setup();
    await type(0, 'Drahtseile');
    await component.update();
    expect(store).not.toHaveBeenCalled();
    const changed = {...TILE, title: {de_DE: 'Drahtseile', en_GB: 'Ropes'}};
    expect(updateAttributes).toHaveBeenCalledWith('a1', {channel: 'ch1', redirects: [OTHER, changed]});
    expect(close).toHaveBeenCalledWith({success: true, payload: changed});
  });

  it('with a new image, uploads it and replaces the tile', async () => {
    const {component, updateAttributes, store} = await setup();
    const file = new File(['png'], 'new.png', {type: 'image/png'});
    await component.pick(file);
    await component.update();
    expect(store).toHaveBeenCalledWith('media', 'store', ['articles.redirects', 'a1', {
      key: 'image', mediaType: 'image/png', alt_text: {}, title: {de_DE: 'new.png'}, file: 'new.png',
    }], file);
    expect(updateAttributes).toHaveBeenCalledWith('a1', {channel: 'ch1', redirects: [OTHER, {
      title: TILE.title, url: TILE.url, imageName: 'new.png', image: {_id: 'm2', fullPath: 'media/new.png'},
    }]});
  });

  it('stays open with the error when the image or the attributes are refused', async () => {
    const image = await setup({stored: {success: false, error: 'too_big'}});
    await image.component.pick(new File(['png'], 'new.png', {type: 'image/png'}));
    await image.component.update();
    expect(image.toast).toHaveBeenCalledWith('error', 'too_big', image.label('image_upload_failed'));
    expect(image.updateAttributes).not.toHaveBeenCalled();
    expect(image.close).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    const refused = await setup({saved: {success: false, error: 'articles:role'}});
    await refused.component.update();
    expect(refused.toast).toHaveBeenCalledWith('error', 'articles:role', refused.label('redirect_update_failed'));
    expect(refused.close).not.toHaveBeenCalled();
  });

  it('keeps Update off without update access to the channel, also after the title is emptied and typed again', async () => {
    const {type, button} = await setup({access: [{key: 'ch1', permissions: {read: true}}]});
    expect(button('update').disabled).toBe(true);
    await type(0, '');
    await type(0, 'Seile');
    expect(button('update').disabled).toBe(true);
  });

  it('closes with its values on Close, a click outside and Escape', async () => {
    const {type, button, close, backdropClick, keydownEvents} = await setup();
    await type(0, 'Drahtseile');
    const values = {title: 'Drahtseile', url: '/seile', image: 'media/one.png'};
    button('close').click();
    expect(close).toHaveBeenLastCalledWith({success: false, values});
    backdropClick.next(new MouseEvent('click'));
    expect(close).toHaveBeenLastCalledWith({success: false, values});
    keydownEvents.next(new KeyboardEvent('keydown', {key: 'Escape'}));
    expect(close).toHaveBeenCalledTimes(3);
  });
});
