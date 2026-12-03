import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {ArticleFormComponent} from '../../../articles/create/article-form.component';
import {OffersTranslationPipe} from '../../i18n/offers.translation';
import {OffersService} from '../../offers.service';
import {CreateArticleDialogComponent} from './create-article-dialog.component';

describe('CreateArticleDialogComponent', () => {
  async function setup() {
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [CreateArticleDialogComponent],
      providers: [
        ...provideJuicebarTesting(),
        OffersTranslationPipe,
        {provide: DialogRef, useValue: {close}},
        {provide: DIALOG_DATA, useValue: {offer: {_id: 'o1', name: 'Fest'}}},
      ],
    });
    signInTestUser();
    const configuration = TestBed.inject(ConfigurationService);
    vi.spyOn(configuration, 'getByKey').mockResolvedValue({success: false});
    vi.spyOn(configuration, 'getBySchema').mockResolvedValue({success: true, payload: []});
    const addArticle = vi.spyOn(TestBed.inject(OffersService), 'addArticle').mockResolvedValue({success: true});
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(CreateArticleDialogComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const form = fixture.debugElement.query(By.directive(ArticleFormComponent)).componentInstance as ArticleFormComponent;
    const element = fixture.nativeElement as HTMLElement;
    const buttons = () => Array.from(element.querySelectorAll<HTMLButtonElement>('app-dialog-actions button'));
    const label = (key: string) => String(TestBed.inject(OffersTranslationPipe).transform(key));
    return {fixture, component: fixture.componentInstance as any, form, addArticle, toast, close, buttons, label};
  }

  /** The form creates the article and hands it on, as its own submit does */
  function created(form: ArticleFormComponent, valid = true) {
    return vi.spyOn(form, 'submit').mockImplementation(async () => {
      if (!valid) return null;
      const result = {success: true, payload: {_id: 'new', type: 'product', name: {en_GB: 'New'}}};
      form.created.emit(result);
      return result;
    });
  }

  it('"Create" creates the article once, adds it to the offer and turns "Cancel" into "Close"', async () => {
    const {component, fixture, form, addArticle, toast, buttons, label} = await setup();
    created(form);
    await component.create();
    await settle(fixture);
    expect(addArticle).toHaveBeenCalledTimes(1);
    expect(addArticle).toHaveBeenCalledWith('o1', 'new');
    expect(toast).toHaveBeenCalledWith('success', label('Article created'), label('success'));
    expect(buttons().map(button => button.textContent?.trim())).toEqual([label('close')]);
  });

  it('a refused adding shows the backend\'s error under "Error" and not "Article created"', async () => {
    const {component, fixture, form, addArticle, toast, label, buttons} = await setup();
    addArticle.mockResolvedValue({success: false, error: 'error_adding_article'});
    created(form);
    await component.create();
    await settle(fixture);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('error', label('error'), '@error_adding_article');
    expect(buttons().length).toBe(1);
  });

  it('a form that is not valid creates and adds nothing and shows nothing', async () => {
    const {component, form, addArticle, toast, buttons, label} = await setup();
    created(form, false);
    await component.create();
    expect(addArticle).not.toHaveBeenCalled();
    expect(toast).not.toHaveBeenCalled();
    expect(buttons()[0].textContent?.trim()).toBe(label('cancel'));
  });

  it('closing reads the list again whether or not an article was created', async () => {
    const {buttons, close} = await setup();
    buttons()[0].click();
    expect(close).toHaveBeenCalledWith(true);
  });
});
