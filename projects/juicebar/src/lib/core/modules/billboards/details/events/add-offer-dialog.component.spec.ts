import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersService} from '../../../offers/offers.service';
import {BillboardsService} from '../../billboards.service';
import {AddOfferDialogComponent} from './add-offer-dialog.component';

describe('AddOfferDialogComponent', () => {
  async function setup() {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [AddOfferDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {billboardId: 'b1'}},
      ],
    });
    signInTestUser();
    const billboards = TestBed.inject(BillboardsService);
    const get = vi.spyOn(billboards, 'get').mockResolvedValue({success: true, payload: {_id: 'b1', offers: ['held']}});
    const addtoBillboard = vi.spyOn(billboards, 'addtoBillboard').mockResolvedValue({success: true});
    const searchOffers = vi.spyOn(TestBed.inject(OffersService), 'searchOffers').mockResolvedValue({items: [
      {_id: 'held', name: {en_GB: 'Held'}},
      {_id: 'summer', name: {en_GB: 'Summer'}},
      {_id: 'winter', name: {de_DE: 'Winter'}},
    ]});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(AddOfferDialogComponent);
    const added: string[][] = [];
    fixture.componentInstance.added.subscribe(list => added.push(list));
    fixture.autoDetectChanges();
    await settle(fixture);
    const ids = () => (fixture.componentInstance as any).options().map((option: {id: string}) => option.id);
    return {fixture, component: fixture.componentInstance as any, get, addtoBillboard, searchOffers, toast, close, added, ids};
  }

  it('on opening reads the billboard twice and the first 10 offers for "", without the billboard\'s own', async () => {
    const {get, searchOffers, ids} = await setup();
    expect(get).toHaveBeenCalledTimes(2);
    expect(searchOffers).toHaveBeenCalledWith(0, 10, {property: 'name', fullText: true, language: 'en_GB', term: ''}, {});
    expect(ids()).toEqual(['summer', 'winter']);
  });

  it('shows an offered offer after its language\'s code and a chosen one by its name in its first language', async () => {
    const {component} = await setup();
    expect(component.options()).toEqual([
      {id: 'summer', label: '[EN] Summer', chosenLabel: 'Summer'},
      {id: 'winter', label: '[DE] Winter', chosenLabel: 'Winter'},
    ]);
  });

  it('a chosen offer leaves the offered ones at once and comes back from the next search after it is unchosen', async () => {
    const {component, fixture, ids, searchOffers} = await setup();
    component.chosen.setValue(['summer']);
    expect(ids()).toEqual(['winter']);
    component.search('summer');
    await settle(fixture);
    expect(searchOffers).toHaveBeenLastCalledWith(0, 10, {property: 'name', fullText: true, language: 'en_GB', term: 'summer'}, {});
    expect(ids()).toEqual(['winter']);
    component.chosen.setValue([]);
    expect(ids()).toEqual(['winter']);
    component.search('');
    await settle(fixture);
    expect(ids()).toEqual(['summer', 'winter']);
  });

  it('"Add" sends the chosen ids, hands back the billboard\'s offers followed by them and closes, without a notice', async () => {
    const {component, addtoBillboard, added, close, toast} = await setup();
    component.chosen.setValue(['summer', 'winter']);
    component.add();
    await component.addPromise();
    expect(addtoBillboard).toHaveBeenCalledWith('b1', {offers: ['summer', 'winter']});
    expect(added).toEqual([['held', 'summer', 'winter']]);
    expect(close).toHaveBeenCalledWith(true);
    expect(toast).not.toHaveBeenCalled();
  });

  it('"Add" with nothing chosen still sends `addtoBillboard` with no offers', async () => {
    const {component, addtoBillboard, added} = await setup();
    component.add();
    await component.addPromise();
    expect(addtoBillboard).toHaveBeenCalledWith('b1', {offers: []});
    expect(added).toEqual([['held']]);
  });
});
