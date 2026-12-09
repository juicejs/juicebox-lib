import {inject, Injectable, signal} from '@angular/core';
import {AbstractControl, Validators} from '@angular/forms';
import {BASE_APP_CONFIG} from '../../../config/base-app.config';
import {SharedTranslationPipe} from '../i18n/shared-translation.pipe';
import {JuiceboxService} from '../services/Juicebox.service';
import {
    LEGACY_REGEX_POLICY, normalisePasswordPolicy, PasswordPolicy, passwordPolicyMessageKey, passwordPolicyValidator,
} from './password-policy';

/**
 * The password rules of a project that takes them from its backend (`BaseAppConfig.passwordPolicy: 'backend'`).
 * Without the option nothing here does anything: the password fields keep the lib's fixed rule.
 */
@Injectable({providedIn: 'root'})
export class PasswordPolicyService {
    private readonly juicebox = inject(JuiceboxService);

    /** The project takes its password rules from the backend */
    readonly fromBackend = inject(BASE_APP_CONFIG, {optional: true})?.passwordPolicy === 'backend';

    private readonly current = signal<PasswordPolicy>(LEGACY_REGEX_POLICY);
    /** The rules read last; until the first answer, and where the backend has none, what the fields asked for before */
    readonly policy = this.current.asReadonly();

    /**
     * Gives a new password's field the backend's rules and leaves its repeat field to the form's own "same password"
     * check. Until the backend answers, and when it doesn't, the field asks for what it asked for before.
     * The call needs no session: a password is also set from a mail link.
     */
    async apply(password: AbstractControl, repeatPassword: AbstractControl): Promise<void> {
        if (!this.fromBackend) return;

        this.current.set(LEGACY_REGEX_POLICY);
        this.setValidators(password, repeatPassword);
        try {
            const result = await this.juicebox.forgotPassword('users', 'getPasswordPolicy', []);
            this.current.set(normalisePasswordPolicy(result?.payload, LEGACY_REGEX_POLICY));
        } catch {
            return;
        }
        this.setValidators(password, repeatPassword);
    }

    /** The text for a `passwordPolicy` error, with the policy's lengths in it */
    message(error: {rule?: string} | null | undefined): string {
        if (!error) return '';
        const policy = this.current();
        return new SharedTranslationPipe(this.juicebox)
            .transform(passwordPolicyMessageKey(error.rule ?? ''))
            .replace('{min}', String(policy.minLength))
            .replace('{max}', String(policy.maxLength));
    }

    private setValidators(password: AbstractControl, repeatPassword: AbstractControl): void {
        password.setValidators([Validators.required, passwordPolicyValidator(this.current())]);
        password.updateValueAndValidity();
        repeatPassword.setValidators([Validators.required]);
        repeatPassword.updateValueAndValidity();
    }
}
