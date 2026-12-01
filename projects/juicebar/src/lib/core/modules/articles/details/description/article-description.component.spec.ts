import {Component, forwardRef, input, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {Subject} from 'rxjs';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {DialogService, RichTextEditorComponent} from '../../../../../ui-components';
import {ChannelService} from '../../../../shared/services/channel.service';
import {ConfigurationService} from '../../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {SELECTED_LANGUAGE_KEY} from '../../articles-shared';
import {ArticlesService} from '../../articles.service';
import {Article} from '../../articles.types';
import {ArticlesTranslationPipe} from '../../i18n/articles.translation';
import {ArticleDescriptionComponent} from './article-description.component';

/** The editor as a plain text field */
@Component({
  selector: 'app-rich-text-editor',
  template: '<textarea class="editor" [value]="value()" (input)="edit($any($event.target).value)"></textarea>',
  providers: [{provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EditorStub), multi: true}],
})
class EditorStub implements ControlValueAccessor {
  readonly config = input<unknown>();
  readonly placeholder = input('');
  readonly ariaLabel = input<string | undefined>();
  protected readonly value = signal('');
  private onChange: (value: string) => void = () => {};
  protected edit(value: string): void {
    this.value.set(value);
    this.onChange(value);
  }
  writeValue(value: string | null): void { this.value.set(value ?? ''); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(): void {}
}

describe('ArticleDescriptionComponent', () => {
  async function setup(options: {carlStahl?: boolean; article?: Partial<Article>; kept?: string; access?: unknown} = {}) {
    localStorage.removeItem(SELECTED_LANGUAGE_KEY);
    if (options.kept) localStorage.setItem(SELECTED_LANGUAGE_KEY, options.kept);
    TestBed.configureTestingModule({
      imports: [ArticleDescriptionComponent],
      providers: [
        ...provideJuicebarTesting(),
        ArticlesTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'a1'})}}}},
      ],
    });
    TestBed.overrideComponent(ArticleDescriptionComponent, {remove: {imports: [RichTextEditorComponent]}, add: {imports: [EditorStub]}});
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    if (options.access) juicebox.setUser({...juicebox.getUser(), attributes: {channelAccess: options.access}});
    const stored: Article = {_id: 'a1', type: 'product', name: {en_GB: 'Rope'}, public: true, archived: false,
      description: {en_GB: '<p>Strong</p>', de_DE: '<p>Stark</p>'}, attributes: {}, ...options.article};
    vi.spyOn(TestBed.inject(ArticlesService), 'get').mockResolvedValue({success: true, payload: stored});
    const put = vi.spyOn(TestBed.inject(ArticlesService), 'put').mockResolvedValue({success: true});
    vi.spyOn(TestBed.inject(ConfigurationService), 'getByKey').mockResolvedValue({success: true, payload: {options: {CSconfig: !!options.carlStahl}}});
    const channels = TestBed.inject(ChannelService);
    vi.spyOn(channels, 'getAllowedLocalesFromChannel').mockResolvedValue(['de_DE', 'en_GB']);
    const fetchTemplates = vi.spyOn(channels, 'fetchTemplates').mockResolvedValue({success: true, payload: [
      {_id: 't2', key: 'formGeneral_de', template: 'Simple'},
      {_id: 't1', key: 'formServices_de', template: 'Detailed text'},
    ]});
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const fixture = TestBed.createComponent(ArticleDescriptionComponent);
    const component = fixture.componentInstance as any;
    const reload = vi.spyOn(component, 'reload').mockImplementation(() => undefined);
    fixture.autoDetectChanges();
    await settle(fixture, 5);
    const element = fixture.nativeElement as HTMLElement;
    const saveButton = () => element.querySelector<HTMLButtonElement>('.form-actions button')!;
    const type = async (text: string) => {
      const editor = element.querySelector<HTMLTextAreaElement>('textarea.editor')!;
      editor.value = text;
      editor.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    return {fixture, element, component, put, toast, reload, fetchTemplates, saveButton, type};
  }

  it('without CSconfig: no "Selected language", the description in the admin\'s language', async () => {
    const {element} = await setup();
    expect(element.textContent).not.toContain('Selected language');
    expect(element.querySelector<HTMLTextAreaElement>('textarea.editor')!.value).toBe('<p>Strong</p>');
    expect(element.querySelector('app-form-template-select')).toBeNull();
  });

  it('keeps the editor\'s cleaning on, so a stored description shows and is saved without what could run code', async () => {
    const {component} = await setup();
    expect((component as any).editorConfig.sanitize).toBe(true);
  });

  it('with CSconfig, a kept de_DE its channel allows: the German description, and the templates named', async () => {
    const {element, fetchTemplates} = await setup({carlStahl: true, kept: 'de_DE', article: {attributes: {channel: 'carlstahl:channel:germany'}}});
    expect(element.textContent).toContain('Selected language');
    expect(element.querySelector<HTMLTextAreaElement>('textarea.editor')!.value).toBe('<p>Stark</p>');
    expect(fetchTemplates).toHaveBeenCalledWith('en');
    expect(element.textContent).toContain('Form Detailed - DE');
    // Sorted by key, the first chosen
    expect(element.textContent).toContain('Form Simple - DE');
    expect(element.querySelector<HTMLTextAreaElement>('.template-text')!.value).toBe('Simple');
  });

  it('one click on "Save" sends the description once, with Public and Archived as loaded, and loads the page again', async () => {
    const {saveButton, type, put, toast, reload, element, fixture} = await setup();
    await type('<p>Stronger</p>');
    saveButton().click();
    await settle(fixture);
    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith('a1', {description: '<p>Stronger</p>', public: true, archived: false}, 'en_GB');
    expect(toast).toHaveBeenCalledWith('success', '@description_updated', 'Success');
    expect(element.textContent).toContain('Description saved');
    expect(reload).toHaveBeenCalled();
  });

  it('leaving with a changed text asks first; an unchanged one leaves', async () => {
    const {component, type} = await setup();
    const open = vi.spyOn(TestBed.inject(DialogService), 'open').mockReturnValue({closed: new Subject()} as never);
    expect(component.canDeactivate()).toBe(true);
    await type('<p>Changed</p>');
    component.canDeactivate();
    expect(open.mock.lastCall![1]).toEqual({data: {action: 'Continue without saving changes'}});
  });

  it('with CSconfig, channel access with only read in the article\'s channel turns "Save" off', async () => {
    const {saveButton} = await setup({
      carlStahl: true,
      article: {attributes: {channel: 'carlstahl:channel:germany'}},
      access: [{key: 'carlstahl:channel:germany', permissions: {read: true}}],
    });
    expect(saveButton().disabled).toBe(true);
  });
});
