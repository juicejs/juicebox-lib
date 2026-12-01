import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {ChannelService} from '../../../../shared/services/channel.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {SELECTED_LANGUAGE_KEY} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleRedirectsComponent} from './article-redirects.component';
import {tileChanged} from './redirects-shared';
import {ArticleRedirect} from '../../articles.types';

const tile = (name: string, extra: Partial<ArticleRedirect> = {}): ArticleRedirect => ({
  title: {de_DE: name, en_GB: `${name} (en)`}, url: {de_DE: `/${name}`}, image: {fullPath: `media/${name}.png`}, ...extra,
});

describe('ArticleRedirectsComponent', () => {
  async function setup(options: {redirects?: ArticleRedirect[]; kept?: string; allowed?: string[]; access?: unknown; dialogResult?: unknown} = {}) {
    localStorage.removeItem(SELECTED_LANGUAGE_KEY);
    localStorage.setItem(SELECTED_LANGUAGE_KEY, options.kept ?? 'de_DE');
    TestBed.configureTestingModule({
      imports: [ArticleRedirectsComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    if (options.access) juicebox.setUser({...juicebox.getUser(), attributes: {channelAccess: options.access}});
    const article: Article = {_id: 'a1', type: 'product', name: {en_GB: 'Rope'},
      attributes: {channel: 'ch1', redirects: options.redirects ?? [tile('seile')]}};
    const get = vi.spyOn(TestBed.inject(ArticlesService), 'get').mockResolvedValue({success: true, payload: article});
    const updateAttributes = vi.spyOn(TestBed.inject(ArticlesService), 'updateAttributes').mockResolvedValue({success: true});
    vi.spyOn(TestBed.inject(ChannelService), 'getAllowedLocalesFromChannel').mockResolvedValue(options.allowed ?? ['de_DE', 'en_GB']);
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({closed: of(options.dialogResult)} as any);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as any);
    const fixture = TestBed.createComponent(ArticleRedirectsComponent);
    const component = fixture.componentInstance as any;
    const reload = vi.spyOn(component, 'reloadPage').mockImplementation(() => undefined);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => String(TestBed.inject(ArticlesTranslationPipe).transform(key));
    const addNew = () => [...element.querySelectorAll<HTMLButtonElement>('button')]
      .find(button => button.textContent!.trim() === label('add_new'))!;
    return {fixture, element, component, get, updateAttributes, open, toast, reload, label, addNew};
  }

  afterEach(() => localStorage.removeItem(SELECTED_LANGUAGE_KEY));

  it('has "Add new" off at four tiles, with the tooltip, and on with three', async () => {
    const four = await setup({redirects: [tile('a'), tile('b'), tile('c'), tile('d')]});
    expect(four.addNew().disabled).toBe(true);
    expect(four.component.addTooltip()).toBe(four.label('max_redirects_reached'));

    TestBed.resetTestingModule();
    const three = await setup({redirects: [tile('a'), tile('b'), tile('c')]});
    expect(three.addNew().disabled).toBe(false);
    expect(three.component.addTooltip()).toBe('');
  });

  it('has "Add new" off with only read access to the article\'s channel', async () => {
    const {addNew} = await setup({access: [{key: 'ch1', permissions: {read: true}}]});
    expect(addNew().disabled).toBe(true);
  });

  it('marks a tile without a URL in the language red, with "Missing URL Destination"', async () => {
    const {element, label} = await setup({redirects: [tile('seile', {url: {en_GB: '/ropes'}})]});
    const shown = element.querySelector('.tile')!;
    expect(shown.classList).toContain('tile--missing');
    expect(shown.textContent).toContain(label('missing_destination_link'));
    expect(shown.textContent).not.toContain(label('missing_title'));
  });

  it('shows "No data to display" without tiles', async () => {
    const {element, label} = await setup({redirects: []});
    expect(element.textContent).toContain(label('no_data_to_display'));
  });

  it('keeps another language as selectedLang and reloads the page', async () => {
    const {component, reload} = await setup();
    component.changeLanguage('en_GB');
    expect(localStorage.getItem(SELECTED_LANGUAGE_KEY)).toBe('en_GB');
    expect(reload).toHaveBeenCalled();
  });

  it('works in the kept language where the channel allows none', async () => {
    const {component, element} = await setup({allowed: [], kept: 'de_DE'});
    expect(component.languages()).toEqual(['de_DE']);
    expect(element.querySelector('.tile-text')!.textContent).toContain('/seile');
  });

  it('removes tile 2 from the stored tiles once confirmed, and reads the article again', async () => {
    const {component, updateAttributes, toast, get, label, fixture} = await setup({
      redirects: [tile('a'), tile('b'), tile('c')], dialogResult: true,
    });
    component.remove(1);
    await settle(fixture);
    expect(updateAttributes).toHaveBeenCalledWith('a1', {channel: 'ch1', redirects: [tile('a'), tile('c')]});
    expect(toast).toHaveBeenCalledWith('success', 'b', `${label('successfully_removed_tile')} 2`);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('removes nothing when the question is cancelled', async () => {
    const {component, updateAttributes, fixture} = await setup({dialogResult: false});
    component.remove(0);
    await settle(fixture);
    expect(updateAttributes).not.toHaveBeenCalled();
  });

  it('tells an added tile with its number and reads the tiles again; a failure as a warning with the error', async () => {
    const added = await setup({redirects: [], dialogResult: {success: true}});
    added.component.add();
    await settle(added.fixture);
    expect(added.toast).toHaveBeenCalledWith('success', `${added.label('successfully_added_tile')} 1`);
    expect(added.get).toHaveBeenCalledTimes(2);

    TestBed.resetTestingModule();
    const failed = await setup({redirects: [], dialogResult: {success: false, error: 'too_big'}});
    failed.component.add();
    await settle(failed.fixture);
    expect(failed.toast).toHaveBeenCalledWith('warning', 'too_big', `${failed.label('adding_tile_failed')} 1`);
    expect(failed.get).toHaveBeenCalledTimes(2);
  });

  it('asks before leaving once a tile\'s dialog was closed with a changed title, and not when closed unchanged', async () => {
    const unchanged = await setup({dialogResult: {success: false, values: {title: 'seile', url: '/seile', image: 'media/seile.png'}}});
    unchanged.component.edit(0);
    expect(unchanged.component.canDeactivate()).toBe(true);

    TestBed.resetTestingModule();
    const changed = await setup({dialogResult: {success: false, values: {title: 'Seile!', url: '/seile', image: 'media/seile.png'}}});
    changed.component.edit(0);
    changed.open.mockReturnValue({closed: of(false)} as any);
    expect(await changed.component.canDeactivate()).toBe(false);
    expect(changed.open.mock.lastCall![1]).toEqual({data: {action: 'Continue without saving changes'}});
  });

  it('compares a dialog\'s title, URL and image in the language with the stored tile', () => {
    const stored = tile('seile');
    expect(tileChanged(stored, {title: 'seile', url: '/seile', image: 'media/seile.png'}, 'de_DE')).toBe(false);
    expect(tileChanged(stored, {title: 'seile', url: '/seile', image: null}, 'de_DE')).toBe(true);
    expect(tileChanged(stored, {title: 'seile (en)', url: '', image: 'media/seile.png'}, 'en_GB')).toBe(false);
  });
});
