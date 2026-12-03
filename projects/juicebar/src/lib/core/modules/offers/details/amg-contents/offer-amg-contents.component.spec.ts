import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {shortFileName} from './amg-contents-shared';
import {AmgContentsService} from './amg-contents.service';
import {OfferAmgContentsComponent} from './offer-amg-contents.component';

describe('OfferAmgContentsComponent', () => {
  // The labels this page added, until they are merged into the offers dictionary
  afterEach(() => vi.useRealTimers());

  async function setup(offer: Partial<Offer>, {canUpdate = true, saved = true} = {}) {
    TestBed.configureTestingModule({
      imports: [OfferAmgContentsComponent],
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
    const offers = TestBed.inject(OffersService);
    vi.spyOn(offers, 'get').mockResolvedValue({_id: 'o1', name: {en_GB: 'Rally'}, ...offer} as Offer);
    const updateOffer = vi.spyOn(offers, 'updateOffer').mockResolvedValue({success: saved});
    const store = vi.spyOn(TestBed.inject(AmgContentsService), 'store')
      .mockResolvedValue({success: true, payload: {_id: 'm1', fileName: 'programme.pdf'}});
    const fixture = TestBed.createComponent(OfferAmgContentsComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const cards = () => Array.from(element.querySelectorAll<HTMLElement>('app-card'));
    const input = (card: number, field: number) => cards()[card].querySelectorAll<HTMLInputElement>('input[type="text"]')[field];
    const type = async (card: number, field: number, text: string) => {
      const target = input(card, field);
      target.value = text;
      target.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    const save = async (card: number) => {
      cards()[card].querySelector<HTMLButtonElement>('button[app-button]')!.click();
      await settle(fixture);
    };
    return {fixture, element, component, updateOffer, store, cards, input, type, save};
  }

  it('saving "Top Content" stores the title in the admin\'s language and shows "Top Content Saved"', async () => {
    const {element, type, save, updateOffer} = await setup({attributes: {}});
    await type(0, 0, 'Welcome');
    await save(0);
    const attributes = updateOffer.mock.lastCall![1]['attributes'] as Record<string, any>;
    expect(updateOffer.mock.lastCall![0]).toBe('o1');
    expect(attributes['top_content'].title).toEqual({en_GB: 'Welcome'});
    expect(attributes['top_content'].download).toEqual({});
    expect(attributes['banner_content']).toEqual({title: {en_GB: ''}, text: {en_GB: ''}});
    expect(element.textContent).toContain('Top Content Saved');
  });

  it('saving "Banner Content" also stores a headline changed in "Top Content", and keeps the other languages', async () => {
    const {type, save, updateOffer} = await setup({attributes: {
      top_content: {title: {de_DE: 'Willkommen'}, headline: {en_GB: 'Old', de_DE: 'Alt'}, download: {fileName: 'a.pdf'}},
      colour: 'red',
    }});
    await type(0, 1, 'New');
    await save(4);
    const attributes = updateOffer.mock.lastCall![1]['attributes'] as Record<string, any>;
    expect(attributes['top_content']).toEqual({title: {de_DE: 'Willkommen'}, headline: {en_GB: 'New', de_DE: 'Alt'}, download: {fileName: 'a.pdf'}});
    expect(attributes['colour']).toBe('red');
  });

  it('a file chosen is uploaded at once as a PDF and shows its name; once saved it is the download', async () => {
    const {component, fixture, element, store, save, updateOffer} = await setup({attributes: {}});
    const file = new File(['%PDF'], 'programme.pdf', {type: 'application/pdf'});
    await component.onFileAdd(file, 'additional_bottom');
    await settle(fixture);
    expect(store).toHaveBeenCalledExactlyOnceWith('offers', 'o1', {
      mediaType: {en_GB: 'PDF', de_DE: 'PDF'}, type: 'pdf', file: 'programme.pdf', name: 'pdf', key: 'standard:pdf', options: {},
    }, file);
    expect(element.textContent).toContain('programme.pdf');
    await save(3);
    const attributes = updateOffer.mock.lastCall![1]['attributes'] as Record<string, any>;
    expect(attributes['additional_bottom_content'].download).toEqual({_id: 'm1', fileName: 'programme.pdf'});
  });

  it('a failed upload shows the content\'s error for three seconds', async () => {
    const {component, fixture, element, store} = await setup({attributes: {}});
    store.mockResolvedValue({success: false});
    vi.useFakeTimers();
    await component.onFileAdd(new File(['x'], 'x.pdf'), 'bottom');
    fixture.detectChanges();
    expect(element.textContent).toContain('Bottom Content File is not uploaded');
    vi.advanceTimersByTime(3000);
    fixture.detectChanges();
    expect(element.textContent).not.toContain('Bottom Content File is not uploaded');
  });

  it('cuts a long file name to 40 characters followed by "..."', () => {
    expect(shortFileName('a'.repeat(50))).toBe('a'.repeat(40) + '...');
    expect(shortFileName('short.pdf')).toBe('short.pdf');
  });

  it('every "Save" is off without offers:role#updated', async () => {
    const {cards} = await setup({attributes: {}}, {canUpdate: false});
    const buttons = cards().map(card => card.querySelector<HTMLButtonElement>('button[app-button]')!);
    expect(buttons.length).toBe(5);
    expect(buttons.every(button => button.disabled)).toBe(true);
  });

  it('an offer without attributes shows all five forms empty', async () => {
    const {cards, element} = await setup({});
    expect(cards().length).toBe(5);
    expect(Array.from(element.querySelectorAll<HTMLInputElement>('input[type="text"]')).every(field => field.value === '')).toBe(true);
    expect(element.textContent).toContain('Select File');
  });

  it('a save the backend refuses shows no notice', async () => {
    const {save, element} = await setup({attributes: {}}, {saved: false});
    await save(0);
    expect(element.textContent).not.toContain('Top Content Saved');
  });
});
