import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {OfferMediaComponent} from './offer-media.component';

describe('OfferMediaComponent', () => {
  async function setup() {
    TestBed.configureTestingModule({
      imports: [OfferMediaComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ConfigurationService), 'getByKey').mockResolvedValue({success: true, payload: {options: {collections: []}}});
    const offers = TestBed.inject(OffersService);
    const get = vi.spyOn(offers, 'get').mockResolvedValue({_id: 'o1', name: {en_GB: 'Summer fest'}, media: []});
    const addMedia = vi.spyOn(offers, 'addMedia').mockResolvedValue({success: false, error: 'media_not_added'});
    const removeMedia = vi.spyOn(offers, 'removeMedia').mockResolvedValue({success: true});
    const updateMedia = vi.spyOn(offers, 'updateMedia').mockResolvedValue({success: true});
    const updateOffer = vi.spyOn(offers, 'updateOffer').mockResolvedValue({success: true});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(OfferMediaComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const label = (key: string) => TestBed.inject(OffersTranslationPipe).transform(key);
    return {component: fixture.componentInstance, get, addMedia, removeMedia, updateMedia, updateOffer, toast, crumb, label};
  }

  it('shows the breadcrumb "Offer" with the offer\'s name', async () => {
    const {crumb} = await setup();
    expect(crumb).toHaveBeenCalledWith({location: 'Offer', subject: 'Summer fest', link: '/main/offers'});
  });

  it('adds an upload to the offer and says so whatever the backend answered, then reads the offer again', async () => {
    const {component, addMedia, toast, get, label} = await setup();
    const file = {_id: 'm1', fileName: 'fest.jpg', fullPath: 'media/offers/fest.jpg'};
    await component.mediaAdded(file);
    expect(addMedia).toHaveBeenCalledWith('o1', file);
    expect(toast).toHaveBeenCalledWith('success', label('image_was_added'));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('takes a removed file off the offer without a notice', async () => {
    const {component, removeMedia, toast, get} = await setup();
    await component.mediaRemoved({_id: 'm1'});
    expect(removeMedia).toHaveBeenCalledWith('o1', {_id: 'm1'});
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('says an edit was saved; shows a refusal as it is, without reading the offer again', async () => {
    const {component, updateMedia, toast, get, label} = await setup();
    await component.mediaUpdated({reference: 'm1', data: {title: {en_GB: 'Front'}}});
    expect(updateMedia).toHaveBeenCalledWith('o1', 'm1', {title: {en_GB: 'Front'}});
    expect(toast).toHaveBeenCalledWith('success', label('media_was_updated'));
    expect(get).toHaveBeenCalledTimes(2);
    updateMedia.mockResolvedValue({success: false, error: 'media_not_found'});
    await component.mediaUpdated({reference: 'm1', data: {}});
    expect(toast).toHaveBeenLastCalledWith('error', 'media_not_found');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('sends the files in their new order as the offer\'s files, without a notice', async () => {
    const {component, updateOffer, toast, get} = await setup();
    const files = [{_id: 'm2'}, {_id: 'm1'}];
    await component.mediaSorted(files);
    expect(updateOffer).toHaveBeenCalledWith('o1', {media: files});
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(2);
  });
});
