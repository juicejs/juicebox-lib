import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {of} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {Offer} from '../../offers.types';
import {OfferContentComponent} from './offer-content.component';
import {OfferEditorImageService} from './offer-editor-image.service';

describe('OfferContentComponent', () => {
  async function setup({canUpdate = true, offer = {}}: {canUpdate?: boolean; offer?: Partial<Offer>} = {}) {
    TestBed.configureTestingModule({
      imports: [OfferContentComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'o1'})}}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({...juicebox.getUser(), roles: canUpdate ? [{role: 'offers:role', permissions: {update: true}}] : []});
    const offers = TestBed.inject(OffersService);
    vi.spyOn(offers, 'get').mockResolvedValue({
      _id: 'o1', name: {en_GB: 'Summer fest'},
      description: {en_GB: '<p>Old</p>', de_DE: '<p>Alt</p>'},
      attributes: {additional_info: {en_GB: 'Info', de_DE: 'Infos'}, dresscode: 'smart'},
      ...offer,
    });
    const updateOffer = vi.spyOn(offers, 'updateOffer').mockResolvedValue({success: true});
    const updateAttributes = vi.spyOn(offers, 'updateAttributes').mockResolvedValue({success: true});
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(OfferContentComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const component = fixture.componentInstance as any;
    const element = fixture.nativeElement as HTMLElement;
    const buttons = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.form-actions button'));
    const label = (key: string) => TestBed.inject(OffersTranslationPipe).transform(key);
    return {fixture, component, element, buttons, updateOffer, updateAttributes, crumb, label};
  }

  afterEach(() => vi.useRealTimers());

  it('shows the texts in the admin\'s language and the breadcrumb "Offer" with the offer\'s name', async () => {
    const {component, crumb} = await setup();
    expect(component.description()).toBe('<p>Old</p>');
    expect(component.information()).toBe('Info');
    expect(crumb).toHaveBeenCalledWith({location: 'Offer', subject: 'Summer fest', link: '/main/offers'});
  });

  it('an offer without texts starts with empty ones', async () => {
    const {component} = await setup({offer: {description: undefined, attributes: {}}});
    expect(component.description()).toBe('');
    expect(component.information()).toBe('');
  });

  it('a Save before its text was changed sends nothing and shows nothing', async () => {
    const {component, updateOffer, updateAttributes, element} = await setup();
    await component.changeDescription();
    await component.changeInformation();
    expect(updateOffer).not.toHaveBeenCalled();
    expect(updateAttributes).not.toHaveBeenCalled();
    expect(element.querySelector('.alert-success')).toBeNull();
  });

  it('saves the description with its other languages kept and shows "Description saved" for 3 seconds', async () => {
    const {component, fixture, updateOffer, element, label} = await setup();
    vi.useFakeTimers();
    component.onDescription('<p>New</p>');
    expect(component.hasUnsavedChanges()).toBe(true);
    await component.changeDescription();
    fixture.detectChanges();
    expect(updateOffer).toHaveBeenCalledWith('o1', {description: {en_GB: '<p>New</p>', de_DE: '<p>Alt</p>'}});
    expect(element.querySelector('.alert-success')!.textContent).toContain(label('description_saved'));
    expect(component.hasUnsavedChanges()).toBe(false);
    vi.advanceTimersByTime(3000);
    fixture.detectChanges();
    expect(element.querySelector('.alert-success')).toBeNull();
  });

  it('the note shows whatever the backend answered', async () => {
    const {component, fixture, updateOffer, element} = await setup();
    updateOffer.mockResolvedValue({success: false, error: 'not_allowed'});
    component.onDescription('<p>New</p>');
    await component.changeDescription();
    fixture.detectChanges();
    expect(element.querySelector('.alert-success')).not.toBeNull();
    // A refused save doesn't count: leaving still asks
    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('after an accepted save leaving asks nothing', async () => {
    const {component, updateOffer} = await setup();
    updateOffer.mockResolvedValue({success: true});
    component.onDescription('<p>New</p>');
    await component.changeDescription();
    expect(component.hasUnsavedChanges()).toBe(false);
  });

  it('saves only additional_info, with its other languages kept, through updateAttributes', async () => {
    const {component, fixture, updateAttributes, updateOffer, element, label} = await setup();
    component.onInformation('More');
    await component.changeInformation();
    fixture.detectChanges();
    expect(updateAttributes).toHaveBeenCalledWith('o1', {additional_info: {en_GB: 'More', de_DE: 'Infos'}});
    expect(updateOffer).not.toHaveBeenCalled();
    expect(element.querySelector('.alert-success')!.textContent).toContain(label('additional_information_saved'));
  });

  it('while either text is saving, both Save buttons are off and spin', async () => {
    const {component, fixture, buttons, updateOffer} = await setup();
    let answer!: (value: unknown) => void;
    updateOffer.mockReturnValue(new Promise(resolve => answer = resolve));
    component.onDescription('<p>New</p>');
    const saving = component.changeDescription();
    fixture.detectChanges();
    expect(buttons().every(button => button.disabled && button.classList.contains('app-button-loading'))).toBe(true);
    answer({success: true});
    await saving;
    fixture.detectChanges();
    expect(buttons().some(button => button.disabled)).toBe(false);
  });

  it('without offers:role#update both Save buttons are off', async () => {
    const {buttons} = await setup({canUpdate: false});
    expect(buttons().length).toBe(2);
    expect(buttons().every(button => button.disabled)).toBe(true);
  });

  it('the editors\' images go to the offer\'s editor image route', async () => {
    const {component} = await setup();
    const upload = vi.spyOn(TestBed.inject(OfferEditorImageService), 'uploadImage').mockReturnValue(of());
    const file = new File(['x'], 'photo.png', {type: 'image/png'});
    component.editorConfig.upload(file);
    expect(upload).toHaveBeenCalledWith(file, 'o1');
  });
});
