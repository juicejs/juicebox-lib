import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {ArticlesService} from '../../articles/articles.service';
import {OffersTranslationPipe} from '../i18n/offers.translation';
import {OfferArticleDetailsComponent} from './details/offer-article-details.component';
import {EditArticleDialogComponent} from './edit-article-dialog.component';
import {EditArticleDialogService} from './edit-article-dialog.service';

describe('EditArticleDialogComponent', () => {
  async function setup(options: {type?: string, related?: boolean, availability?: boolean, readable?: boolean} = {}) {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [EditArticleDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {articleId: 'a1', offer: {_id: 'o1', name: 'Fest'}}},
      ],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setUser({_id: 'u', roles: [{role: 'articles:role', permissions: {availability: options.availability !== false}}], attributes: {}});
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getByKey').mockResolvedValue({success: true, payload: {options: {related_articles: !!options.related}}});
    vi.spyOn(configuration, 'getBySchema').mockResolvedValue({success: true, payload: []});
    const article = {_id: 'a1', type: options.type ?? 'ticket', name: {en_GB: 'Summer Ticket'}, attributes: {}};
    const getArticle = vi.spyOn(TestBed.inject(EditArticleDialogService), 'getArticle')
      .mockResolvedValue(options.readable === false ? null : article as never);
    vi.spyOn(TestBed.inject(ArticlesService), 'get').mockResolvedValue({success: true, payload: article as never});
    vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(EditArticleDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as any;
    const label = (key: string) => String(TestBed.inject(OffersTranslationPipe).transform(key));
    const keys = () => component.tabs().map((tab: any) => tab.key);
    const footer = () => Array.from(element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')).map(button => button.textContent?.trim());
    const open = async (key: string) => {
      component.selectedIndex.set(keys().indexOf(key));
      await settle(fixture);
    };
    return {fixture, element, component, label, keys, footer, open, getArticle, close};
  }

  it('reads the article and opens a ticket on "Details", without Schedule, Booking or Package', async () => {
    const {keys, component, getArticle, element} = await setup();
    expect(getArticle).toHaveBeenCalledWith('a1');
    expect(keys()).toEqual(['details', 'description', 'attributes', 'media', 'stocks', 'availability', 'visitors', 'hardticket']);
    expect(component.activeKey()).toBe('details');
    expect(element.querySelector('app-offer-article-details')).not.toBeNull();
    expect(component.article()).toEqual(expect.objectContaining({shortDescription: {}, prices: [], offer_id: 'o1'}));
  });

  it('an article of type calendar has "Booking", one of type package "Package"', async () => {
    expect((await setup({type: 'calendar'})).keys()).toContain('booking');
    TestBed.resetTestingModule();
    expect((await setup({type: 'package'})).keys()).toContain('package');
  });

  it('without articles:role#availability there is no "Availability"', async () => {
    const {keys} = await setup({availability: false});
    expect(keys()).not.toContain('availability');
  });

  it('with related_articles an event has "Related Articles", a ticket has not', async () => {
    expect((await setup({type: 'event', related: true})).keys().at(-1)).toBe('related_articles');
    TestBed.resetTestingModule();
    expect((await setup({type: 'ticket', related: true})).keys()).not.toContain('related_articles');
  });

  it('an article that can\'t be read leaves the dialog without tabs', async () => {
    const {element} = await setup({readable: false});
    expect(element.querySelector('app-tabs')).toBeNull();
  });

  it('shows "Close" and "Save", "Close" alone on Media and no footer on Booking', async () => {
    const {footer, open, label} = await setup({type: 'calendar'});
    expect(footer()).toEqual([label('close'), label('save').trim()]);
    await open('media');
    expect(footer()).toEqual([label('close')]);
    await open('booking');
    expect(footer()).toEqual([]);
  });

  it('what is typed on Details stays when Description and then Details are opened again', async () => {
    const {fixture, open} = await setup();
    const details = () => fixture.debugElement.query(By.directive(OfferArticleDetailsComponent)).componentInstance as any;
    const first = details();
    first.form.controls.name.setValue('Winter Ticket');
    first.form.controls.name.markAsDirty();
    await open('description');
    await open('details');
    expect(details()).not.toBe(first);
    expect(details().form.controls.name.value).toBe('Winter Ticket');
  });

  it('"Save" asks the open tab to save, without waiting for it', async () => {
    const {fixture, element} = await setup();
    const details = fixture.debugElement.query(By.directive(OfferArticleDetailsComponent)).componentInstance as any;
    const save = vi.spyOn(details, 'save').mockReturnValue(new Promise(() => undefined));
    element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[1].click();
    await Promise.resolve();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('"Close" closes the dialog', async () => {
    const {element, close} = await setup();
    element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button')[0].click();
    expect(close).toHaveBeenCalled();
  });
});
