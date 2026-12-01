import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../services/Juicebox.service';
import {assetContentItems} from './asset-content';
import {AssetSearchDialogComponent} from './asset-search-dialog.component';
import {AssetKind, LedgerAsset} from './asset-selector.types';
import {AssetsService} from './assets.service';

const KINDS: AssetKind[] = [
  {name: 'tickets', filter: 'ticket', disabled: false},
  {name: 'package', filter: 'package', disabled: true},
  {name: 'vouchers', filter: 'voucher', disabled: false},
  {name: 'coupons', filter: 'coupon', disabled: true},
];

function voucher(index: number): LedgerAsset {
  return {id: `v${index}`, title: {en_GB: `Voucher ${index}`}, quantity: 5, amount: 10, tags: ['gift']};
}

describe('AssetSearchDialogComponent', () => {
  async function setup(publishers = [{address: 'addr-1', organisation_id: 'org-1'}], count = 25) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AssetSearchDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {type: 'vouchers', types: KINDS}},
      ],
    });
    signInTestUser();
    vi.spyOn(TestBed.inject(JuiceboxService), 'getLoggedInOrganisation').mockResolvedValue({_id: 'org-1'});
    const service = TestBed.inject(AssetsService);
    const fetchPublishers = vi.spyOn(service, 'fetchPublishers').mockResolvedValue({success: true, payload: {publishers, count: publishers.length}});
    const fetchAll = vi.spyOn(service, 'fetchAll').mockResolvedValue({
      success: true,
      payload: {assets: Array.from({length: 10}, (_, index) => voucher(index)), count},
    });
    const fixture = TestBed.createComponent(AssetSearchDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const choose = () => element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[1];
    return {fixture, element, component: fixture.componentInstance as any, fetchPublishers, fetchAll, close, choose};
  }

  it('lists the vouchers of the organisation\'s publisher, 10 to a page, starting on the vouchers', async () => {
    const {fetchPublishers, fetchAll, element} = await setup();
    expect(fetchPublishers).toHaveBeenCalledWith(0, 200, {});
    expect(fetchAll).toHaveBeenCalledWith(0, 10, 'addr-1', {filters: {type: 'voucher', title: '', language: 'en_GB'}});
    expect(element.querySelectorAll('tbody tr.clickable-row').length).toBe(10);
    expect(element.querySelector('.paginator-range')?.textContent).toContain('25');
  });

  it('"Choose" is off until an asset is selected, and hands the asset on', async () => {
    const {component, choose, close, fixture} = await setup();
    expect(choose().disabled).toBe(true);
    component.select(component.rows()[2]);
    await settle(fixture);
    expect(choose().disabled).toBe(false);
    choose().click();
    expect(close).toHaveBeenCalledWith(expect.objectContaining({id: 'v2'}));
  });

  it('for an organisation without a ledger publisher it lists no assets', async () => {
    const {fetchAll, component} = await setup([{address: 'other', organisation_id: 'org-2'}]);
    expect(fetchAll).not.toHaveBeenCalled();
    expect(component.rows()).toEqual([]);
  });

  it('another kind reads its first page; a kind the configuration does not offer is off', async () => {
    const {component, fetchAll, element, fixture} = await setup();
    component.onPage({pageIndex: 2, pageSize: 10, length: 25});
    await settle(fixture);
    expect(fetchAll).toHaveBeenLastCalledWith(2, 10, 'addr-1', expect.anything());
    component.chooseKind(KINDS[0]);
    await settle(fixture);
    expect(fetchAll).toHaveBeenLastCalledWith(0, 10, 'addr-1', {filters: {type: 'ticket', title: '', language: 'en_GB'}});
    const packageButton = Array.from(element.querySelectorAll<HTMLButtonElement>('.asset-kinds button'))[1];
    expect(packageButton.disabled).toBe(true);
  });

  it('lists each content property but the title with its label and value', () => {
    const items = assetContentItems({
      id: 'a',
      content: {
        title: {value: {en_GB: 'Gala'}},
        seat: {type: 'text', label: {en_GB: 'Seat'}, value: 'Row 4'},
        vip: {type: 'boolean', value: true},
        empty: {type: 'text', value: null},
      },
    }, 'en_GB');
    expect(items).toEqual([
      {key: 'seat', label: 'Seat', labelCode: 'EN', text: 'Row 4', flag: null},
      {key: 'vip', label: 'vip', labelCode: null, text: '', flag: true},
    ]);
  });

  it('labels a property in the first language it has, with that language\'s code, where the admin\'s is missing', () => {
    const items = assetContentItems({
      id: 'a',
      content: {
        seat: {type: 'text', label: {de_DE: 'Platz'}, value: 'Reihe 4'},
        row: {type: 'text', label: {}, value: '4'},
      },
    }, 'en_GB');
    expect(items.map(item => [item.labelCode, item.label])).toEqual([['DE', 'Platz'], [null, 'Missing name translation']]);
  });
});
