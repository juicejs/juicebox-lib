import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleMediaComponent} from './article-media.component';

describe('ArticleMediaComponent', () => {
  async function setup() {
    TestBed.configureTestingModule({
      imports: [ArticleMediaComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ConfigurationService), 'getByKey').mockResolvedValue({success: true, payload: {options: {collections: []}}});
    const articles = TestBed.inject(ArticlesService);
    const get = vi.spyOn(articles, 'get').mockResolvedValue({success: true, payload: {_id: 'a1', type: 'product', name: {en_GB: 'Shirt'}, media: []}});
    const addMedia = vi.spyOn(articles, 'addMedia').mockResolvedValue({success: false, error: 'media_not_added'});
    const removeMedia = vi.spyOn(articles, 'removeMedia').mockResolvedValue({success: true});
    const updateMedia = vi.spyOn(articles, 'updateMedia').mockResolvedValue({success: true});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as any);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(ArticleMediaComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const label = (key: string) => TestBed.inject(ArticlesTranslationPipe).transform(key);
    return {fixture, component: fixture.componentInstance as any, get, addMedia, removeMedia, updateMedia, toast, crumb, label};
  }

  it('shows the article\'s name and " - Media" in the breadcrumb', async () => {
    const {crumb} = await setup();
    expect(crumb).toHaveBeenCalledWith({location: 'Articles', subject: 'Shirt - Media', link: '/main/article'});
  });

  it('adds an upload to the article and says so whatever the backend answered, then reads the article again', async () => {
    const {component, addMedia, toast, get, label} = await setup();
    const file = {_id: 'm1', fileName: 'shirt.jpg', fullPath: 'media/articles/shirt.jpg'};
    await component.added(file);
    expect(addMedia).toHaveBeenCalledWith('a1', file);
    expect(toast).toHaveBeenCalledWith('success', label('image_was_added'));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('takes a removed file off the article without a notice', async () => {
    const {component, removeMedia, toast, get} = await setup();
    await component.removed({_id: 'm1'});
    expect(removeMedia).toHaveBeenCalledWith('a1', {_id: 'm1'});
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('shows the backend\'s refusal of an edit as it is, without reading the article again', async () => {
    const {component, updateMedia, toast, get, label} = await setup();
    await component.updated({reference: 'm1', data: {title: {en_GB: 'Front'}}});
    expect(updateMedia).toHaveBeenCalledWith('a1', 'm1', {title: {en_GB: 'Front'}});
    expect(toast).toHaveBeenCalledWith('success', label('media_was_updated'));
    expect(get).toHaveBeenCalledTimes(2);
    updateMedia.mockResolvedValue({success: false, error: 'Not allowed'});
    await component.updated({reference: 'm1', data: {}});
    expect(toast).toHaveBeenLastCalledWith('error', 'Not allowed');
    expect(get).toHaveBeenCalledTimes(2);
  });
});
