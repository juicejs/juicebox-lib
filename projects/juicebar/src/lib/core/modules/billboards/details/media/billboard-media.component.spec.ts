import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {BillboardMediaComponent} from './billboard-media.component';

describe('BillboardMediaComponent', () => {
  // The labels this group adds, until they are merged into the dictionary

  async function setup() {
    TestBed.configureTestingModule({
      imports: [BillboardMediaComponent],
      providers: [
        ...provideJuicebarTesting(),
        BillboardsTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'b1'})}}}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(ConfigurationService), 'getByKey').mockResolvedValue({success: true, payload: {options: {collections: []}}});
    const service = TestBed.inject(BillboardsService);
    const get = vi.spyOn(service, 'get').mockResolvedValue({success: true, payload: {_id: 'b1', title: {en_GB: 'Market'}, media: []}});
    const addMedia = vi.spyOn(service, 'addMedia').mockResolvedValue({success: true});
    const removeMedia = vi.spyOn(service, 'removeMedia').mockResolvedValue({success: true});
    const updateMedia = vi.spyOn(service, 'updateMedia').mockResolvedValue({success: true});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(BillboardMediaComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    return {component: fixture.componentInstance, element, get, addMedia, removeMedia, updateMedia, toast, crumb};
  }

  it('reads the billboard and shows "Billboards" with its title as the breadcrumb', async () => {
    const {get, crumb} = await setup();
    expect(get).toHaveBeenCalledWith('b1', {});
    expect(crumb).toHaveBeenCalledWith({location: 'Billboards', subject: 'Market', link: '/main/billboards'});
  });

  it('lists the files without up or down arrows', async () => {
    const {element} = await setup();
    expect(element.textContent).not.toContain('Order');
  });

  it('an accepted upload says "Image was added", a refused one shows its error; the billboard is read again either way', async () => {
    const {component, addMedia, toast, get} = await setup();
    const file = {_id: 'm1', fileName: 'market.jpg', fullPath: 'media/billboards/market.jpg'};
    await component.mediaAdded(file);
    expect(addMedia).toHaveBeenCalledWith('b1', file);
    expect(toast).toHaveBeenLastCalledWith('success', 'Image was added');
    expect(get).toHaveBeenCalledTimes(2);
    addMedia.mockResolvedValue({success: false, error: 'media_not_added'});
    await component.mediaAdded(file);
    expect(toast).toHaveBeenLastCalledWith('error', 'media_not_added');
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('an accepted removal reads the billboard again without a notice; a refused one shows the error and reads nothing', async () => {
    const {component, removeMedia, toast, get} = await setup();
    await component.mediaRemoved({_id: 'm1'});
    expect(removeMedia).toHaveBeenCalledWith('b1', {_id: 'm1'});
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(2);
    removeMedia.mockResolvedValue({success: false, error: 'media_not_found'});
    await component.mediaRemoved({_id: 'm1'});
    expect(toast).toHaveBeenLastCalledWith('error', 'media_not_found');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('an accepted edit says "Media was updated"; a refusal shows the backend\'s error as it is, without reading again', async () => {
    const {component, updateMedia, toast, get} = await setup();
    await component.mediaUpdated({reference: 'm1', data: {title: {en_GB: 'Front'}}});
    expect(updateMedia).toHaveBeenCalledWith('b1', 'm1', {title: {en_GB: 'Front'}});
    expect(toast).toHaveBeenLastCalledWith('success', 'Media was updated');
    expect(get).toHaveBeenCalledTimes(2);
    updateMedia.mockResolvedValue({success: false, error: 'media_not_found'});
    await component.mediaUpdated({reference: 'm1', data: {}});
    expect(toast).toHaveBeenLastCalledWith('error', 'media_not_found');
    expect(get).toHaveBeenCalledTimes(2);
  });
});
