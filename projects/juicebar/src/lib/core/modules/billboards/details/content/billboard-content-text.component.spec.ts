import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../../testing/juicebar-testing';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {BillboardsService} from '../../billboards.service';
import {Billboard} from '../../billboards.types';
import {BillboardsTranslationPipe} from '../../i18n/billboards.translation';
import {BillboardContentField} from './billboard-content.types';
import {BillboardContentTextComponent} from './billboard-content-text.component';

describe('BillboardContentTextComponent', () => {
  const BILLBOARD: Billboard = {
    _id: 'b1',
    title: {en_GB: 'Vendor', de_DE: 'Händler'},
    attributes: {aboutUs: {en_GB: '<p>About</p>', de_DE: '<p>Über</p>'}},
  };

  async function setup(field: BillboardContentField, answer: unknown = {success: true, payload: BILLBOARD}, saved = true) {
    TestBed.configureTestingModule({
      imports: [BillboardContentTextComponent],
      providers: [
        ...provideJuicebarTesting(),
        BillboardsTranslationPipe,
        {provide: ActivatedRoute, useValue: {parent: {snapshot: {paramMap: convertToParamMap({id: 'b1'})}}}},
      ],
    });
    signInTestUser();
    const billboards = TestBed.inject(BillboardsService);
    const get = vi.spyOn(billboards, 'get').mockResolvedValue(answer as never);
    const update = vi.spyOn(billboards, 'updateBillboard').mockResolvedValue({success: saved});
    vi.spyOn(billboards, 'manageOpeningTimes').mockResolvedValue({success: true});
    const juicebox = TestBed.inject(JuiceboxService);
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const crumb = vi.spyOn(juicebox, 'navigationEvent');
    const fixture = TestBed.createComponent(BillboardContentTextComponent);
    fixture.componentRef.setInput('field', field);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const label = (key: string) => TestBed.inject(BillboardsTranslationPipe).transform(key);
    return {fixture, component: fixture.componentInstance as any, element, get, update, toast, crumb, label};
  }

  afterEach(() => vi.useRealTimers());

  it('reads the billboard without options, shows "About Us:" with its text and sets the breadcrumb', async () => {
    const {component, element, get, crumb, label} = await setup('aboutUs');
    expect(get).toHaveBeenCalledWith('b1');
    expect(element.querySelector('.field-title')!.textContent).toBe(`${label('aboutUs')}:`);
    expect(component.text()).toBe('<p>About</p>');
    expect(crumb).toHaveBeenCalledWith({location: label('billboards'), subject: 'Vendor', link: '/main/billboards'});
  });

  it('a billboard without the field starts with an empty text', async () => {
    const {component} = await setup('imprint');
    expect(component.text()).toBe('');
  });

  it('"Save" sends the field\'s texts in every language 0.3 seconds later, unchanged too, without a notice', async () => {
    const {component, update, toast} = await setup('imprint');
    vi.useFakeTimers();
    component.save();
    expect(update).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(update).toHaveBeenCalledWith('b1', {'attributes.imprint': {en_GB: ''}});
    expect(toast).not.toHaveBeenCalled();
  });

  it('a text typed is sent with the other languages as read; accepted, it counts as saved', async () => {
    const {component, update, get} = await setup('aboutUs');
    vi.useFakeTimers();
    component.text.set('<p>New</p>');
    expect(component.hasUnsavedChanges()).toBe(true);
    component.save();
    await vi.advanceTimersByTimeAsync(300);
    await component.savePromise();
    expect(update).toHaveBeenCalledWith('b1', {'attributes.aboutUs': {en_GB: '<p>New</p>', de_DE: '<p>Über</p>'}});
    expect(component.hasUnsavedChanges()).toBe(false);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('after a refused save the text still counts as not saved', async () => {
    const {component} = await setup('aboutUs', undefined, false);
    vi.useFakeTimers();
    component.text.set('<p>New</p>');
    component.save();
    await vi.advanceTimersByTimeAsync(300);
    await component.savePromise();
    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('where the billboard cannot be read, the editor stays empty, no breadcrumb is set and "Save" sends nothing', async () => {
    const {component, update, crumb} = await setup('aboutUs', {success: false, error: 'not_found'});
    vi.useFakeTimers();
    expect(component.text()).toBe('');
    expect(crumb).not.toHaveBeenCalled();
    component.save();
    await vi.advanceTimersByTimeAsync(300);
    expect(update).not.toHaveBeenCalled();
  });

  it('"Opening Times" shows the opening times with no editor or Save of its own, and still sets the breadcrumb', async () => {
    const {element, crumb, label} = await setup('openingTimes');
    expect(element.querySelector('app-billboard-opening-times')).not.toBeNull();
    expect(element.querySelector(':scope > .form-actions')).toBeNull();
    expect(crumb).toHaveBeenCalledWith({location: label('billboards'), subject: 'Vendor', link: '/main/billboards'});
  });
});
