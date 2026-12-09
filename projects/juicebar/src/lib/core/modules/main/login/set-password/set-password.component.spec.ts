import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, Router} from '@angular/router';
import {of} from 'rxjs';
import {provideJuicebarTesting, settle} from '../../../../../../testing/juicebar-testing';
import {HelperService} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {SetPasswordComponent} from './set-password.component';

describe('SetPasswordComponent: the page an invitation link leads to', () => {
  // setLanguage keeps the language in localStorage, which the other test files share
  afterEach(() => localStorage.removeItem('language'));

  async function setup(answers: Record<string, unknown>) {
    TestBed.configureTestingModule({
      imports: [SetPasswordComponent],
      providers: [...provideJuicebarTesting(), {provide: ActivatedRoute, useValue: {params: of({hash: 'h1'})}}],
    });
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setLanguage('en_GB');
    const request = vi.spyOn(juicebox, 'forgotPassword').mockImplementation(async (_service, method) => answers[method]);
    const toast = vi.spyOn(juicebox, 'showToast').mockImplementation(() => undefined);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(TestBed.inject(HelperService), 'pause').mockResolvedValue(undefined as never);
    const fixture = TestBed.createComponent(SetPasswordComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    return {fixture, component: fixture.componentInstance as any, request, toast, navigate};
  }

  it('sends a link that is no longer valid away with the reason', async () => {
    const {toast, navigate} = await setup({isActivationHashValid: {success: false, error: 'expired'}});
    expect(toast).toHaveBeenCalledWith('error', 'This activation link is no longer valid. Please ask your administrator for a new one.');
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('tells an account with a company login to use that', async () => {
    const {toast} = await setup({isActivationHashValid: {success: false, error: 'sso_required'}});
    expect(toast).toHaveBeenCalledWith('error', 'This account signs in with your company account. Please use the company login.');
  });

  it('activates the account with the password set and goes to the login', async () => {
    const {component, fixture, request, toast, navigate} = await setup({
      isActivationHashValid: {success: true}, activateUser: {success: true},
    });
    expect(navigate).not.toHaveBeenCalled();
    component.setPasswordForm.setValue({password: 'Abcdefg1', repeatPassword: 'Abcdefg1'});
    component.setPassword();
    await component.savePromise();
    await settle(fixture);
    expect(request).toHaveBeenCalledWith('users', 'activateUser', ['h1', 'Abcdefg1', 'Abcdefg1']);
    expect(toast).toHaveBeenCalledWith('success', 'Password changed');
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('asks nothing of the backend for a password that misses the rule, or two that differ', async () => {
    const {component, request} = await setup({isActivationHashValid: {success: true}});
    component.setPasswordForm.setValue({password: 'short', repeatPassword: 'short'});
    component.setPassword();
    component.setPasswordForm.setValue({password: 'Abcdefg1', repeatPassword: 'Abcdefg2'});
    component.setPassword();
    expect(request).not.toHaveBeenCalledWith('users', 'activateUser', expect.anything());
  });
});
