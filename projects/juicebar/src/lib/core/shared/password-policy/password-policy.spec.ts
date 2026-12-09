import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { provideJuicebarTesting, signInTestUser } from '../../../../testing/juicebar-testing';
import { BASE_APP_CONFIG, BaseAppConfig } from '../../../config/base-app.config';
import { JuiceboxService } from '../services/Juicebox.service';
import {
  LEGACY_PASSWORD_POLICY, LEGACY_REGEX_POLICY, normalisePasswordPolicy, PasswordPolicy, passwordPolicyValidator,
} from './password-policy';
import { PasswordPolicyService } from './password-policy.service';

/** The rule a password misses under a policy, or null */
function missedRule(policy: PasswordPolicy, password: string): string | null {
  return passwordPolicyValidator(policy)(new FormControl(password))?.['passwordPolicy'].rule ?? null;
}

describe('password policy: the rules', () => {
  const strict: PasswordPolicy = {
    minLength: 12, maxLength: 20, requireLowercase: true, requireUppercase: true, requireDigit: true, requireSpecial: true,
  };

  it('names the first rule a password misses', () => {
    expect(missedRule(strict, 'Ab1!')).toBe('min-length');
    expect(missedRule(strict, 'Ab1!' + 'x'.repeat(20))).toBe('max-length');
    expect(missedRule(strict, 'ABCDEFGHIJ1!')).toBe('lowercase');
    expect(missedRule(strict, 'abcdefghij1!')).toBe('uppercase');
    expect(missedRule(strict, 'Abcdefghijk!')).toBe('digit');
    expect(missedRule(strict, 'Abcdefghijk1')).toBe('special');
    expect(missedRule(strict, 'Abcdefghij1!')).toBeNull();
  });

  it('allows every character, and leaves an empty value to "required"', () => {
    expect(missedRule(LEGACY_REGEX_POLICY, 'Pass word1§."/\\')).toBeNull();
    expect(missedRule(LEGACY_REGEX_POLICY, '')).toBeNull();
  });

  it('counts bytes too: bcrypt reads 72 of them', () => {
    const long: PasswordPolicy = { ...LEGACY_PASSWORD_POLICY, maxLength: 100 };
    expect(missedRule(long, 'ä'.repeat(36))).toBeNull();
    expect(missedRule(long, 'ä'.repeat(37))).toBe('max-length');
  });

  it('reads the backend\'s answer, with the screen\'s own rule where the backend has none', () => {
    expect(normalisePasswordPolicy(null, LEGACY_REGEX_POLICY)).toBe(LEGACY_REGEX_POLICY);
    expect(normalisePasswordPolicy({ minLength: '14', requireSpecial: true }, LEGACY_REGEX_POLICY)).toEqual({
      minLength: 14, maxLength: 64, requireLowercase: false, requireUppercase: false, requireDigit: false, requireSpecial: true,
    });
  });
});

describe('PasswordPolicyService: a project\'s password fields', () => {
  // setLanguage keeps the language in localStorage, which the other test files share
  afterEach(() => localStorage.removeItem('language'));

  function setup(passwordPolicy: BaseAppConfig['passwordPolicy'], answer: () => Promise<unknown>) {
    const config: BaseAppConfig = { apiUrl: '', appName: 'test', modules: [], passwordPolicy };
    TestBed.configureTestingModule({
      providers: [...provideJuicebarTesting(), { provide: BASE_APP_CONFIG, useValue: config }],
    });
    signInTestUser();
    const juicebox = TestBed.inject(JuiceboxService);
    juicebox.setLanguage('en_GB');
    const request = vi.spyOn(juicebox, 'forgotPassword').mockImplementation(answer);
    const fixedRule = () => ({ password: true });
    const form = new FormGroup({
      password: new FormControl('', [Validators.required, fixedRule]),
      repeatPassword: new FormControl('', [Validators.required, fixedRule]),
    });
    return { service: TestBed.inject(PasswordPolicyService), form, request };
  }

  it('leaves the fields alone and asks nothing without the option', async () => {
    const { service, form, request } = setup(undefined, async () => ({ success: true, payload: { minLength: 12 } }));
    await service.apply(form.controls.password, form.controls.repeatPassword);
    form.setValue({ password: 'Abcdefg1', repeatPassword: 'Abcdefg1' });
    expect(request).not.toHaveBeenCalled();
    expect(form.controls.password.errors).toEqual({ password: true });
    expect(form.controls.repeatPassword.errors).toEqual({ password: true });
  });

  it('gives the password the backend\'s rules and the repeat field none of its own', async () => {
    const { service, form, request } = setup('backend', async () => ({ success: true, payload: { minLength: 12, maxLength: 64 } }));
    await service.apply(form.controls.password, form.controls.repeatPassword);
    expect(request).toHaveBeenCalledWith('users', 'getPasswordPolicy', []);

    form.setValue({ password: 'short', repeatPassword: 'short' });
    expect(form.controls.password.errors).toEqual({ passwordPolicy: { rule: 'min-length' } });
    expect(form.controls.repeatPassword.errors).toBeNull();
    expect(service.message(form.controls.password.errors?.['passwordPolicy'])).toBe('Password must be at least 12 characters long');

    form.setValue({ password: 'twelve chars', repeatPassword: 'twelve chars' });
    expect(form.controls.password.errors).toBeNull();
  });

  it('asks for what the fields asked for before while the backend has not answered, and when it fails', async () => {
    const { service, form } = setup('backend', () => Promise.reject(new Error('offline')));
    await service.apply(form.controls.password, form.controls.repeatPassword);
    form.setValue({ password: 'abcdefgh', repeatPassword: 'abcdefgh' });
    expect(form.controls.password.errors).toEqual({ passwordPolicy: { rule: 'uppercase' } });
    expect(service.message(form.controls.password.errors?.['passwordPolicy'])).toBe('Password must contain an uppercase letter (A–Z)');
    form.setValue({ password: 'Abcdefg1', repeatPassword: 'Abcdefg1' });
    expect(form.valid).toBe(true);
  });
});
