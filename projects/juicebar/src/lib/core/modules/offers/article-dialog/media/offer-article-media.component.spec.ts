import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../../articles/articles.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {ARTICLE_DIALOG_CONTEXT} from '../article-dialog-tab';
import {AssetContentService} from './asset-content.service';
import {OfferArticleMediaComponent} from './offer-article-media.component';

describe('OfferArticleMediaComponent', () => {
  async function setup() {
    const stored: Article = {_id: 'a1', type: 'ticket', name: {en_GB: 'Ticket'}, media: [], stocks: [{strategy: 'ticketstock', attributes: {asset: 'asset-1'}}]};
    TestBed.configureTestingModule({
      imports: [OfferArticleMediaComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article: signal<Article | null>(stored), offer: {_id: 'o1', name: 'Fest'}}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ConfigurationService), 'getByKey').mockResolvedValue({success: true, payload: {options: {collections: []}}});
    const articles = TestBed.inject(ArticlesService);
    const get = vi.spyOn(articles, 'get').mockResolvedValue({success: true, payload: stored});
    const addMedia = vi.spyOn(articles, 'addMedia').mockResolvedValue({success: false, error: 'media_not_added'});
    const removeMedia = vi.spyOn(articles, 'removeMedia').mockResolvedValue({success: true});
    const updateMedia = vi.spyOn(articles, 'updateMedia').mockResolvedValue({success: true});
    const content = vi.spyOn(TestBed.inject(AssetContentService), 'setContentProperty').mockResolvedValue({success: true});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(OfferArticleMediaComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const label = (key: string) => String(TestBed.inject(OffersTranslationPipe).transform(key));
    return {component: fixture.componentInstance as any, get, addMedia, removeMedia, updateMedia, content, toast, crumb, label};
  }

  it('reads the article through the articles service and sets no breadcrumb', async () => {
    const {get, crumb} = await setup();
    expect(get).toHaveBeenCalledWith('a1');
    expect(crumb).not.toHaveBeenCalled();
  });

  it('a ticket card becomes the card of the first stock\'s asset; the file is added and "Image was added" shows', async () => {
    const {component, content, addMedia, toast, get, label} = await setup();
    const file = {_id: 'm1', key: 'ticket:card', fullPath: 'media/articles/card.jpg'};
    await component.added(file);
    expect(content).toHaveBeenCalledWith('asset-1', 'card', {type: 'image', value: 'media/articles/card.jpg'});
    expect(addMedia).toHaveBeenCalledWith('a1', file);
    expect(toast).toHaveBeenCalledWith('success', label('image_was_added'));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('a file of another media type changes no asset', async () => {
    const {component, content} = await setup();
    await component.added({_id: 'm2', key: 'gallery', fullPath: 'media/articles/x.jpg'});
    expect(content).not.toHaveBeenCalled();
  });

  it('a changed file shows "Media was updated"; a refusal shows the backend\'s error and reads nothing again', async () => {
    const {component, updateMedia, toast, get, label} = await setup();
    await component.updated({reference: 'm1', data: {title: {en_GB: 'New'}}});
    expect(toast).toHaveBeenCalledWith('success', label('media_was_updated'));
    expect(get).toHaveBeenCalledTimes(2);
    updateMedia.mockResolvedValue({success: false, error: 'not allowed'});
    await component.updated({reference: 'm1', data: {}});
    expect(toast).toHaveBeenLastCalledWith('error', 'not allowed');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('a removed file is taken off without a notice', async () => {
    const {component, removeMedia, toast} = await setup();
    await component.removed({_id: 'm1'});
    expect(removeMedia).toHaveBeenCalledWith('a1', {_id: 'm1'});
    expect(toast).not.toHaveBeenCalled();
  });
});
