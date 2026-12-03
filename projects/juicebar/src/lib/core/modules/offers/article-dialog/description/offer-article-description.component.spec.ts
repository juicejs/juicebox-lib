import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {Article} from '../../../articles/articles.types';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {ARTICLE_DIALOG_CONTEXT} from '../article-dialog-tab';
import {OfferArticleDescriptionComponent} from './offer-article-description.component';

describe('OfferArticleDescriptionComponent', () => {
  async function setup(description: Article['description'] = {en_GB: '<p>Hello</p>', de_DE: '<p>Hallo</p>'}) {
    const article = signal<Article | null>({_id: 'a1', type: 'product', name: {en_GB: 'Shirt'}, description});
    TestBed.configureTestingModule({
      imports: [OfferArticleDescriptionComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: ARTICLE_DIALOG_CONTEXT, useValue: {article, offer: {_id: 'o1', name: 'Fest'}}},
      ],
    });
    signInTestUser();
    const update = vi.spyOn(TestBed.inject(OffersService), 'updateArticle').mockResolvedValue({success: true});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(OfferArticleDescriptionComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const label = (key: string) => String(TestBed.inject(OffersTranslationPipe).transform(key));
    return {fixture, element: fixture.nativeElement as HTMLElement, component: fixture.componentInstance as any, article, update, toast, label};
  }

  it('opens with the description in the admin\'s language, and no insert-image button', async () => {
    const {component, element} = await setup();
    expect(component.text.value).toBe('<p>Hello</p>');
    expect(element.querySelector('[title="Insert Image"]')).toBeNull();
  });

  it('saves the text as it stands, changed or not, in the admin\'s language, and says so', async () => {
    const {component, update, toast, label} = await setup();
    await component.save();
    expect(update).toHaveBeenCalledWith('a1', {description: {en_GB: '<p>Hello</p>'}});
    expect(toast).toHaveBeenCalledWith('success', label('success'), label('description_saved'));
    component.text.setValue('<p>World</p>');
    await component.save();
    expect(update).toHaveBeenLastCalledWith('a1', {description: {en_GB: '<p>World</p>'}});
  });

  it('an article without a description opens empty', async () => {
    const {component} = await setup(null as never);
    expect(component.text.value).toBe('');
  });

  it('what was typed goes onto the dialog\'s article when the tab is left, the other languages staying', async () => {
    const {component, fixture, article} = await setup();
    component.text.setValue('<p>World</p>');
    fixture.destroy();
    expect(article()!.description).toEqual({en_GB: '<p>World</p>', de_DE: '<p>Hallo</p>'});
  });
});
