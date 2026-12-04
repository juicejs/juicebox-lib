import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {provideJuicebarTesting, settle, signInTestUser} from '../../../../../testing/juicebar-testing';
import {ListingStateService} from '../../../shared/components/listing-pane/listing-pane';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {BillboardsService} from '../billboards.service';
import {BillboardsTranslationPipe} from '../i18n/billboards.translation';
import {BillboardCreateComponent} from './billboard-create.component';

describe('BillboardCreateComponent', () => {
  // The labels this group adds, until they are merged into the dictionary

  async function setup(answer: unknown = {success: true, payload: {_id: 'new'}}) {
    TestBed.configureTestingModule({
      imports: [BillboardCreateComponent],
      providers: [...provideJuicebarTesting(), provideRouter([{path: '**', children: []}]), BillboardsTranslationPipe],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    const navigation = vi.spyOn(juicebox, 'navigationEvent');
    const toast = vi.spyOn(juicebox, 'showToast').mockReturnValue(undefined as never);
    const createBillboard = vi.spyOn(TestBed.inject(BillboardsService), 'createBillboard').mockResolvedValue(answer as never);
    const forget = vi.spyOn(TestBed.inject(ListingStateService), 'forget');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(BillboardCreateComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance;
    const field = element.querySelector<HTMLInputElement>('input')!;
    const type = async (text: string) => {
      field.value = text;
      field.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    const clickCreate = async () => {
      element.querySelector<HTMLButtonElement>('.form-actions button')!.click();
      await settle(fixture);
    };
    return {fixture, element, component, juicebox, navigation, toast, createBillboard, forget, navigate, field, type, clickCreate};
  }

  it('shows "Billboards" and "Create billboard", leading to the listing, and an empty "Title:"', async () => {
    const {navigation, element, field} = await setup();
    expect(navigation).toHaveBeenCalledWith({location: 'Billboards', subject: 'Create billboard', link: '/main/billboards'});
    expect(element.textContent).toContain('Title:');
    expect(field.value).toBe('');
    expect(field.placeholder).toBe('Title');
  });

  it('"Create" before anything was typed sends nothing and shows "You must include title."', async () => {
    const {clickCreate, createBillboard, element} = await setup();
    await clickCreate();
    expect(createBillboard).not.toHaveBeenCalled();
    expect(element.textContent).toContain('You must include title.');
  });

  it('an emptied title shows its message once left, and "Create" sends nothing', async () => {
    const {type, field, fixture, element, clickCreate, createBillboard} = await setup();
    await type('Markt');
    await type('');
    field.dispatchEvent(new Event('blur'));
    await settle(fixture);
    expect(element.textContent).toContain('You must include title.');
    await clickCreate();
    expect(createBillboard).not.toHaveBeenCalled();
  });

  it('creates "Sommer Märkte" with its slug, the fallback organisation and Home, then opens the listing afresh', async () => {
    const {type, clickCreate, createBillboard, forget, navigate, toast, component, juicebox} = await setup();
    await type('Sommer Märkte');
    await clickCreate();
    expect(createBillboard).toHaveBeenCalledTimes(1);
    expect(createBillboard.mock.lastCall).toEqual([{
      title: {en_GB: 'Sommer Märkte'},
      entity_id: '5bcedfd587cfe0115c5df959',
      slug: {en_GB: 'sommer-maerkte'},
      attributes: {headerComponents: [{name: 'home', label: {en_GB: 'Home', de_DE: 'Home'}}]},
    }]);
    // The signed-in staff member keeps having no organisation
    expect(juicebox.getUser().organisation_id).toBeUndefined();
    expect(forget).toHaveBeenCalledWith('billboards');
    expect(navigate).toHaveBeenCalledWith('/main/billboards');
    expect(toast).not.toHaveBeenCalled();
    expect(component.form.dirty).toBe(false);
  });

  it('sends the staff member\'s organisation', async () => {
    const {juicebox, type, clickCreate, createBillboard} = await setup();
    juicebox.setUser({...juicebox.getUser(), organisation_id: 'org1'});
    await type('Markt');
    await clickCreate();
    expect((createBillboard.mock.lastCall![0] as any).entity_id).toBe('org1');
  });

  it('Enter in the field creates as "Create" does', async () => {
    const {type, field, fixture, createBillboard} = await setup();
    await type('Markt');
    field.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    await settle(fixture);
    expect(createBillboard).toHaveBeenCalledTimes(1);
  });

  it('a refusal shows the error as an error and keeps the page with its title, still not saved', async () => {
    const {type, clickCreate, toast, navigate, component, field} = await setup({success: false, error: 'not_allowed'});
    await type('Markt');
    await clickCreate();
    expect(toast).toHaveBeenCalledWith('error', 'Error', 'not_allowed');
    expect(navigate).not.toHaveBeenCalled();
    expect(field.value).toBe('Markt');
    expect(component.form.dirty).toBe(true);
  });
});
