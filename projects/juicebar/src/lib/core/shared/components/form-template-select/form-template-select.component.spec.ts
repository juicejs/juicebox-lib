import {TestBed} from '@angular/core/testing';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../services/Juicebox.service';
import {FormTemplateSelectComponent, templateName} from './form-template-select.component';

describe('templateName', () => {
  it('names the services and general templates by their type and language, any other by its key', () => {
    expect(templateName('formServices_de')).toBe('Form Detailed - DE');
    expect(templateName('FORMGENERAL_en')).toBe('Form Simple - EN');
    expect(templateName('offer_de')).toBe('offer_de');
  });
});

describe('FormTemplateSelectComponent', () => {
  async function setup(result: unknown, language?: string) {
    TestBed.configureTestingModule({imports: [FormTemplateSelectComponent], providers: [...provideJuicebarTesting()]});
    signInTestUser();
    const toast = vi.spyOn(TestBed.inject(JuiceboxService), 'showToast').mockReturnValue(undefined as never);
    const fetchTemplates = vi.fn().mockResolvedValue(result);
    const fixture = TestBed.createComponent(FormTemplateSelectComponent);
    fixture.componentRef.setInput('fetchTemplatesFn', fetchTemplates);
    if (language) fixture.componentRef.setInput('language', language);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {element: fixture.nativeElement as HTMLElement, fetchTemplates, toast};
  }

  it('reads the templates by the two-letter code and shows the first by key, under "@select_template"', async () => {
    const {element, fetchTemplates} = await setup({success: true, payload: [
      {_id: '2', key: 'formServices_de', template: 'Detailed'},
      {_id: '1', key: 'formGeneral_de', template: 'Simple'},
    ]}, 'de_DE');
    expect(fetchTemplates).toHaveBeenCalledWith('de');
    expect(element.textContent).toContain('@select_template');
    expect(element.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe('Simple');
  });

  it('shows nothing without templates, and the error where they can\'t be read', async () => {
    const empty = await setup({success: true, payload: []});
    expect(empty.element.querySelector('textarea')).toBeNull();
    TestBed.resetTestingModule();
    const failed = await setup({success: false, error: 'Not found'});
    expect(failed.toast).toHaveBeenCalledWith('error', 'Error fetching form templates, Not found');
  });
});
