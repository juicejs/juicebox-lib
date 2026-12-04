import {EventEmitter} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService} from '../../../../../ui-components';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersService} from '../../../offers/offers.service';
import {Offer} from '../../../offers/offers.types';
import {BillboardsService} from '../../billboards.service';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {AddOfferDialogComponent} from './add-offer-dialog.component';
import {BillboardEventsComponent, offerEnded} from './billboard-events.component';

describe('BillboardEventsComponent', () => {
  const OFFERS: Record<string, Offer> = {
    A: {_id: 'A', name: {en_GB: 'Alpha'}, public: true},
    B: {_id: 'B', name: {de_DE: 'Beta'}, public: false},
    C: {_id: 'C', name: {en_GB: 'Gamma'}, public: true, endDate: '2000-01-01T00:00:00Z'},
    D: {_id: 'D', name: {en_GB: 'Delta'}, public: true},
  };

  async function setup(answer: unknown = {success: true, payload: {_id: 'b1', title: {en_GB: 'Vendor'}, offers: ['A', 'B', 'C']}}) {
    TestBed.configureTestingModule({
      imports: [BillboardEventsComponent],
      providers: [
        ...provideJuicebarTesting(),
        BillboardsTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'b1'})}}}},
      ],
    });
    signInTestUser();
    const billboards = TestBed.inject(BillboardsService);
    const get = vi.spyOn(billboards, 'get').mockResolvedValue(answer as never);
    const update = vi.spyOn(billboards, 'updateBillboard').mockResolvedValue({success: true});
    const removeOffer = vi.spyOn(billboards, 'removeOffer').mockResolvedValue({success: true});
    const getOffer = vi.spyOn(TestBed.inject(OffersService), 'get').mockImplementation(async (id: string) => OFFERS[id] ?? null);
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const added = new EventEmitter<string[]>();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({componentInstance: {added}} as never);
    const fixture = TestBed.createComponent(BillboardEventsComponent);
    fixture.autoDetectChanges();
    await settle(fixture, 5);
    const component = fixture.componentInstance as any;
    const ids = () => component.rows().map((row: {_id: string}) => row._id);
    const label = (key: string) => TestBed.inject(BillboardsTranslationPipe).transform(key);
    return {fixture, component, get, update, removeOffer, getOffer, toast, crumb, open, added, ids, label};
  }

  it('reads each offer without options and lists them in the billboard\'s order, with "Index", "Name" and "Action"', async () => {
    const {getOffer, ids, component, label} = await setup();
    expect(getOffer.mock.calls).toEqual([['A'], ['B'], ['C']]);
    expect(ids()).toEqual(['A', 'B', 'C']);
    expect(component.columns.map((column: {label: string}) => column.label)).toEqual([label('Index'), label('name'), label('action')]);
  });

  it('strikes through an offer that is not public or has ended; a name only in German shows to an English admin', async () => {
    const {component} = await setup();
    expect(component.rows().map((row: {name: string, struck: boolean}) => [row.name, row.struck]))
      .toEqual([['Alpha', false], ['Beta', true], ['Gamma', true]]);
    expect(offerEnded({_id: 'x', name: '', endDate: '2999-01-01'})).toBe(false);
  });

  it('sets the breadcrumb "Billboards" with the billboard\'s title once the offers are read', async () => {
    const {crumb, label} = await setup();
    expect(crumb).toHaveBeenCalledWith({location: label('billboards'), subject: 'Vendor', link: '/main/billboards'});
  });

  it('a removal waiting behind a move is not stored back by it', async () => {
    const {component, fixture, update, removeOffer} = await setup();
    component.move(component.rows()[1], 'up');
    component.remove(component.rows()[2]);
    await settle(fixture);
    expect(removeOffer).toHaveBeenCalledWith('b1', 'C');
    for (const call of update.mock.calls) expect((call[1] as {offers: string[]}).offers).not.toContain('C');
  });

  it('"Add" keeps the billboard\'s offers where the dialog hands back only the chosen ones', async () => {
    const {component, fixture, added, update} = await setup();
    component.add();
    added.emit(['D']);
    await settle(fixture, 5);
    component.move(component.rows()[0], 'down');
    await settle(fixture);
    expect(update).toHaveBeenLastCalledWith('b1', {offers: ['B', 'A', 'C', 'D']});
  });

  it('the bin on one of two rows of the same offer keeps the other copy in the billboard\'s list', async () => {
    const {component, fixture, update} = await setup({success: true, payload: {_id: 'b1', title: {en_GB: 'Vendor'}, offers: ['A', 'B', 'A']}});
    component.remove(component.rows()[2]);
    await settle(fixture);
    component.move(component.rows()[1], 'up');
    await settle(fixture);
    expect(update).toHaveBeenLastCalledWith('b1', {offers: ['B', 'A']});
  });

  it('the arrows and bins are off while the list is read again after "Add"', async () => {
    const {component, fixture, added, getOffer} = await setup();
    let release!: () => void;
    getOffer.mockImplementationOnce(() => new Promise(resolve => release = () => resolve(OFFERS['A'])));
    component.add();
    added.emit(['D']);
    fixture.detectChanges();
    const buttons = [...fixture.nativeElement.querySelectorAll('.move-buttons button, .dt-row-actions button')] as HTMLButtonElement[];
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every(button => button.disabled)).toBe(true);
    release();
    await settle(fixture, 5);
    expect(component.loading()).toBe(false);
  });

  it('the up arrow moves an offer up, the first to the end, stores the order and reads the billboard again', async () => {
    const {component, fixture, ids, update, get, getOffer} = await setup();
    component.move(component.rows()[1], 'up');
    expect(ids()).toEqual(['B', 'A', 'C']);
    await settle(fixture);
    expect(update).toHaveBeenLastCalledWith('b1', {offers: ['B', 'A', 'C']});
    component.move(component.rows()[0], 'up');
    expect(ids()).toEqual(['A', 'C', 'B']);
    await settle(fixture);
    expect(update).toHaveBeenLastCalledWith('b1', {offers: ['A', 'C', 'B']});
    expect(get).toHaveBeenCalledTimes(3);
    expect(getOffer).toHaveBeenCalledTimes(3);
  });

  it('the down arrow on the last offer moves it to the top', async () => {
    const {component, fixture, ids, update} = await setup();
    component.move(component.rows()[2], 'down');
    expect(ids()).toEqual(['C', 'A', 'B']);
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('b1', {offers: ['C', 'A', 'B']});
  });

  it('a move keeps an offer that cannot be read in its place in the stored list', async () => {
    const {component, fixture, ids, update} = await setup({success: true, payload: {_id: 'b1', title: {en_GB: 'Vendor'}, offers: ['A', 'gone', 'B', 'C']}});
    expect(ids()).toEqual(['A', 'B', 'C']);
    component.move(component.rows()[1], 'up');
    await settle(fixture);
    expect(ids()).toEqual(['B', 'A', 'C']);
    expect(update).toHaveBeenCalledWith('b1', {offers: ['B', 'gone', 'A', 'C']});
  });

  it('after the bin, a move does not store the removed offer again', async () => {
    const {component, fixture, update} = await setup();
    component.remove(component.rows()[0]);
    component.move(component.rows()[1], 'up');
    await settle(fixture);
    expect(update).toHaveBeenCalledWith('b1', {offers: ['C', 'B']});
  });

  it('the bin takes the offer off at once, asks nothing, shows nothing and sends `deleteOffer`', async () => {
    const {component, fixture, ids, removeOffer, open, toast} = await setup();
    component.remove(component.rows()[0]);
    expect(ids()).toEqual(['B', 'C']);
    // Sent in its turn in the moves' queue
    await settle(fixture);
    expect(removeOffer).toHaveBeenCalledWith('b1', 'A');
    expect(open).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
  });

  it('"Add" opens "Add Offer", which Escape leaves open; the offers it hands back are read again and listed', async () => {
    const {component, open, added, fixture, ids, getOffer} = await setup();
    component.add();
    expect(open).toHaveBeenCalledWith(AddOfferDialogComponent, {data: {billboardId: 'b1'}, disableClose: true, closeOnEscape: false});
    getOffer.mockClear();
    added.emit(['A', 'B', 'C', 'D']);
    await settle(fixture, 5);
    expect(getOffer.mock.calls).toEqual([['A'], ['B'], ['C'], ['D']]);
    expect(ids()).toEqual(['A', 'B', 'C', 'D']);
  });

  it('where the billboard cannot be read, no offer is read and no breadcrumb is set', async () => {
    const {getOffer, crumb, ids} = await setup({success: false, error: 'not_found'});
    expect(getOffer).not.toHaveBeenCalled();
    expect(crumb).not.toHaveBeenCalled();
    expect(ids()).toEqual([]);
  });
});
