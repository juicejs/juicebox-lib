import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { provideJuicebarTesting, settle } from '../../../../../testing/juicebar-testing';
import { JuiceboxService } from '../../../shared/services/Juicebox.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [LoginComponent], providers: provideJuicebarTesting() });
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });
});

describe('LoginComponent: company login (SSO)', () => {
  // setLanguage keeps the language in localStorage, which the other test files share
  afterEach(() => {
    localStorage.removeItem('language');
    vi.unstubAllGlobals();
  });

  async function setup(providersAnswer: () => Promise<unknown>, queryParams: Record<string, string> = {}) {
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: providersAnswer })));
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [...provideJuicebarTesting(), { provide: ActivatedRoute, useValue: { snapshot: { queryParams } } }],
    });
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setLanguage('en_GB');
    const auth = vi.spyOn(juicebox, 'auth').mockResolvedValue({
      success: true,
      organisations: [{ _id: 'o1', name: 'City' }, { _id: 'o2', name: 'State', isDefault: true }],
    } as never);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.autoDetectChanges();
    await settle(fixture);
    const element = fixture.nativeElement as HTMLElement;
    const type = async (email: string) => {
      fixture.componentInstance.loginForm.controls['email'].setValue(email);
      await settle(fixture);
    };
    const shown = () => ({
      password: !!element.querySelector('input[type="password"]'),
      button: element.querySelector('.login-button')?.textContent?.trim(),
      forgot: !!element.querySelector('.forgot-password-button'),
    });
    return { fixture, component: fixture.componentInstance, auth, type, shown };
  }

  const PROVIDERS = { success: true, payload: [{ id: 'city', enabled: true, verified_domains: ['Stadt.example'] }] };

  it('keeps the password form on a backend without company logins, whatever is typed', async () => {
    for (const answer of [async () => ({ success: false }), () => Promise.reject(new Error('404'))]) {
      TestBed.resetTestingModule();
      const { type, shown } = await setup(answer);
      await type('chief@stadt.example');
      expect(shown()).toEqual({ password: true, button: 'Sign in', forgot: true });
    }
  });

  it('offers the company login for an e-mail of its domain, and the password form for any other', async () => {
    const { type, shown } = await setup(async () => PROVIDERS);
    await type('chief@stadt.example');
    expect(shown()).toEqual({ password: false, button: 'Continue with company login', forgot: false });
    await type('chief@elsewhere.example');
    expect(shown()).toEqual({ password: true, button: 'Sign in', forgot: true });
  });

  it('back from the company login, swaps the code for a session and starts on the user\'s default organisation', async () => {
    const { component, auth, fixture } = await setup(async () => PROVIDERS, { sso_code: 'abc' });
    await settle(fixture);
    expect(auth).toHaveBeenCalledWith('juicebox:sso', { code: 'abc' }, null);
    expect(component.org()).toBe(true);
    expect(component.loginForm.value.organisation_id).toBe('o2');
  });

  it('back from a company login without an account, says so', async () => {
    const { component, auth } = await setup(async () => PROVIDERS, { sso_error: 'no_account' });
    expect(auth).not.toHaveBeenCalled();
    expect(component.errorMessage()).toBe('sso_no_account');
  });
});
