import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {OfferSuggestedEventsComponent} from './offer-suggested-events.component';

function offer(id: string, extra: Partial<Offer> = {}): Offer {
  return {_id: id, name: {en_GB: 'Event ' + id}, public: true, ...extra};
}

describe('OfferSuggestedEventsComponent', () => {
  // The labels this page added, until they are merged into the offers dictionary

  async function setup(suggested: string[] | undefined, {offers = [offer('o1'), offer('o2'), offer('o3')], saved = true, canUpdate = true} = {}) {
    TestBed.configureTestingModule({
      imports: [OfferSuggestedEventsComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({_id: 'u1', firstname: 'Test', lastname: 'User', email: 'test@example.com', attributes: {},
      roles: canUpdate ? [{role: 'offers:role', permissions: {updated: true}}] : []});
    const service = TestBed.inject(OffersService);
    vi.spyOn(service, 'get').mockResolvedValue(offer('o1', {attributes: {colour: 'red', suggested_events: suggested}}));
    const fetchOffers = vi.spyOn(service, 'fetchOffers').mockImplementation(async (page: number, limit: number) =>
      ({offers: offers.slice(page * limit, (page + 1) * limit), count: offers.length}));
    const updateOffer = vi.spyOn(service, 'updateOffer').mockResolvedValue({success: saved});
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(OfferSuggestedEventsComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const lists = () => Array.from(element.querySelectorAll('.pick-list')).map(list =>
      Array.from(list.querySelectorAll('.pick-label')).map(label => label.textContent!.trim()));
    const saveButton = () => element.querySelector<HTMLButtonElement>('.form-actions button')!;
    return {fixture, element, fetchOffers, updateOffer, toast, lists, saveButton};
  }

  it('offers the public offers that are not archived, the offer itself among them, the chosen ones on the right', async () => {
    const {lists, fetchOffers} = await setup(['o3'], {offers: [offer('o1'), offer('o2', {public: false}), offer('o4', {archived: true}), offer('o3')]});
    expect(fetchOffers).toHaveBeenCalledWith(0, 100, {});
    expect(lists()).toEqual([['Event o1'], ['Event o3']]);
  });

  it('an organisation with 150 public offers offers all 150', async () => {
    const {lists, fetchOffers} = await setup([], {offers: Array.from({length: 150}, (_, index) => offer('x' + index))});
    expect(fetchOffers).toHaveBeenCalledTimes(2);
    expect(lists()[0].length).toBe(150);
  });

  it('saves the chosen offers in their order and only then says so', async () => {
    const {saveButton, fixture, updateOffer, toast} = await setup(['o2', 'o1']);
    saveButton().click();
    await settle(fixture);
    expect(updateOffer).toHaveBeenCalledExactlyOnceWith('o1', {attributes: {colour: 'red', suggested_events: ['o2', 'o1']}});
    expect(toast).toHaveBeenCalledExactlyOnceWith('success', 'Suggested Events saved successfully!');
  });

  it('a save the backend refuses shows only "Suggested Events not saved!"', async () => {
    const {saveButton, fixture, toast} = await setup([], {saved: false});
    saveButton().click();
    await settle(fixture);
    expect(toast).toHaveBeenCalledExactlyOnceWith('error', 'Suggested Events not saved!');
  });

  it('"Deselect all" moves every chosen offer to the start of the left list', async () => {
    const {element, fixture, lists} = await setup(['o3']);
    element.querySelectorAll<HTMLButtonElement>('.pick-controls button')[1].click();
    await settle(fixture);
    expect(lists()).toEqual([['Event o3', 'Event o1', 'Event o2'], []]);
  });

  it('"Save" is off without offers:role#updated', async () => {
    const {saveButton} = await setup([], {canUpdate: false});
    expect(saveButton().disabled).toBe(true);
  });
});
