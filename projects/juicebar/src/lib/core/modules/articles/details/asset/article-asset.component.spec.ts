import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleAssetComponent} from './article-asset.component';
import {AssetsService} from '../../../../shared/components/asset-selector/assets.service';
import {ArticleLedgerAsset as LedgerAsset} from '../../articles.types';

const ASSETS: Record<string, LedgerAsset> = {
  master: {_id: 'master', name: 'Ticket#', master: true},
  plain: {_id: 'plain', name: 'Voucher', master: false},
};

describe('ArticleAssetComponent', () => {
  async function setup(attributes: Record<string, unknown> = {}) {
    TestBed.configureTestingModule({
      imports: [ArticleAssetComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({...juicebox.getUser(), wallets: [{address: 'wallet-1'}, {address: 'wallet-2'}]});
    const articles = TestBed.inject(ArticlesService);
    const article: Article = {_id: 'a1', type: 'ticket', name: {en_GB: 'Concert'}, attributes};
    vi.spyOn(articles, 'get').mockResolvedValue({success: true, payload: article});
    const put = vi.spyOn(articles, 'put').mockResolvedValue({success: true});
    const ledger = TestBed.inject(AssetsService);
    const get = vi.spyOn(ledger, 'get').mockImplementation(async (id: string) => ({success: true, payload: ASSETS[id]}));
    const fetchAll = vi.spyOn(ledger, 'fetchAll').mockResolvedValue({success: true, payload: {assets: Object.values(ASSETS)}});
    const fixture = TestBed.createComponent(ArticleAssetComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, put, get, fetchAll};
  }

  it('offers the first 5 assets of the first wallet not archived, and reads 5 with the text typed as the name', async () => {
    const {component, fetchAll} = await setup();
    expect(fetchAll).toHaveBeenCalledWith(0, 5, 'wallet-1', {filters: {archived: false}});
    component.typed('Ticket');
    expect(fetchAll).toHaveBeenLastCalledWith(0, 5, 'wallet-1', {filters: {name: 'Ticket', archived: false}});
    component.opened();
    expect(fetchAll).toHaveBeenLastCalledWith(0, 5, 'wallet-1', {filters: {archived: false}});
  });

  it('holds the article\'s asset, offers the assets with its name, and shows the times for an NFT asset', async () => {
    const before = new Date(1970, 0, 1, 1, 30);
    const {component, fetchAll, element} = await setup({asset: {_id: 'master', type: 'nft', validityBefore: before.toISOString()}});
    expect(component.chosen()).toBe('master');
    expect(fetchAll).toHaveBeenCalledWith(0, 5, 'wallet-1', {filters: {name: 'Ticket#'}});
    expect(element.querySelectorAll('app-timepicker').length).toBe(2);
    expect(component.times.getRawValue().before).toEqual(expect.objectContaining({hour: 1, minute: 30}));
  });

  it('shows the times after choosing a master asset and hides them for another', async () => {
    const {fixture, component, element} = await setup();
    await component.choose('master');
    await settle(fixture);
    expect(element.querySelectorAll('app-timepicker').length).toBe(2);
    await component.choose('plain');
    await settle(fixture);
    expect(element.querySelectorAll('app-timepicker').length).toBe(0);
  });

  it('saves an asset named "…#" as nft with the times on 1 January 1970, and the article\'s type as asset', async () => {
    const {fixture, component, put} = await setup();
    await component.choose('master');
    component.times.setValue({before: {hour: 2, minute: 15, second: 0}, after: null});
    component.save();
    await settle(fixture);
    expect(put).toHaveBeenCalledWith('a1', {
      attributes: {asset: {_id: 'master', type: 'nft', validityBefore: new Date(1970, 0, 1, 2, 15), validityAfter: new Date(1970, 0, 1)}},
      type: 'asset',
    });
  });

  it('keeps the type of the page\'s previous save for an asset not named "…#", none at first', async () => {
    const {fixture, component, put} = await setup();
    await component.choose('plain');
    component.save();
    await settle(fixture);
    expect(put.mock.lastCall![1]['attributes'].asset.type).toBe('');
    await component.choose('master');
    component.save();
    await settle(fixture);
    await component.choose('plain');
    component.save();
    await settle(fixture);
    expect(put.mock.lastCall![1]['attributes'].asset.type).toBe('nft');
  });
});
