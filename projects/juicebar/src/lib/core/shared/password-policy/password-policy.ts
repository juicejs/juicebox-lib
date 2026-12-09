import {AbstractControl, ValidationErrors, ValidatorFn} from '@angular/forms';

/**
 * The password rules a backend enforces (`users.getPasswordPolicy`), for a project that takes them from there
 * (`BaseAppConfig.passwordPolicy`). The backend is the enforcement; this lets a screen name the rule a password
 * misses before the server refuses it.
 */
export interface PasswordPolicy {
    minLength: number;
    maxLength: number;
    requireLowercase: boolean;
    requireUppercase: boolean;
    requireDigit: boolean;
    requireSpecial: boolean;
}

/** A backend without a policy: eight characters and nothing else */
export const LEGACY_PASSWORD_POLICY: PasswordPolicy = {
    minLength: 8,
    maxLength: 64,
    requireLowercase: false,
    requireUppercase: false,
    requireDigit: false,
    requireSpecial: false
};

/**
 * What the admin's own password fields ask for without a policy: 8 to 64 characters with a lower case letter, an
 * upper case letter and a digit. Their starting value, and their fallback when the policy cannot be read.
 */
export const LEGACY_REGEX_POLICY: PasswordPolicy = {
    minLength: 8,
    maxLength: 64,
    requireLowercase: true,
    requireUppercase: true,
    requireDigit: true,
    requireSpecial: false
};

/** bcrypt ignores everything past 72 bytes; an umlaut is two of them */
const BCRYPT_MAX_BYTES = 72;

const LOWERCASE = /[a-z]/;
const UPPERCASE = /[A-Z]/;
const DIGIT = /[0-9]/;
/** Neither letter, number nor whitespace */
const SPECIAL = /[^\p{L}\p{N}\s]/u;

/** The backend's answer as a policy; `fallback` is what the screen asked for before, used where the backend has none */
export function normalisePasswordPolicy(options: any, fallback: PasswordPolicy = LEGACY_PASSWORD_POLICY): PasswordPolicy {
    if (!options) return fallback;
    return {
        minLength: positiveInt(options.minLength, fallback.minLength),
        maxLength: positiveInt(options.maxLength, fallback.maxLength),
        requireLowercase: options.requireLowercase === true,
        requireUppercase: options.requireUppercase === true,
        requireDigit: options.requireDigit === true,
        requireSpecial: options.requireSpecial === true
    };
}

/**
 * One `passwordPolicy` error with the first rule the password misses (`{rule}`). Every character is allowed; the
 * value is not trimmed, so the password saved is the one typed. An empty value is `Validators.required`'s.
 */
export function passwordPolicyValidator(policy: PasswordPolicy): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
        const value = control.value;
        if (typeof value !== 'string' || !value) return null;

        if (value.length < policy.minLength) return {passwordPolicy: {rule: 'min-length'}};
        if (value.length > policy.maxLength) return {passwordPolicy: {rule: 'max-length'}};
        if (byteLength(value) > BCRYPT_MAX_BYTES) return {passwordPolicy: {rule: 'max-length'}};
        if (policy.requireLowercase && !LOWERCASE.test(value)) return {passwordPolicy: {rule: 'lowercase'}};
        if (policy.requireUppercase && !UPPERCASE.test(value)) return {passwordPolicy: {rule: 'uppercase'}};
        if (policy.requireDigit && !DIGIT.test(value)) return {passwordPolicy: {rule: 'digit'}};
        if (policy.requireSpecial && !SPECIAL.test(value)) return {passwordPolicy: {rule: 'special'}};

        return null;
    };
}

/** The shared dictionary's key for a missed rule; its text has `{min}` and `{max}` for the policy's lengths */
export function passwordPolicyMessageKey(rule: string): string {
    switch (rule) {
        case 'max-length': return 'pass_max_length';
        case 'lowercase': return 'pass_requires_lowercase';
        case 'uppercase': return 'pass_requires_uppercase';
        case 'digit': return 'pass_requires_digit';
        case 'special': return 'pass_requires_special';
        default: return 'pass_min_length';
    }
}

function positiveInt(value: any, fallback: number): number {
    const parsed = typeof value === 'number' ? value : parseInt(value, 10);
    return isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function byteLength(value: string): number {
    return new TextEncoder().encode(value).length;
}
