import {inject, Injectable} from '@angular/core';
import {AbstractControl, ValidationErrors, ValidatorFn} from '@angular/forms';
import {Juice} from './juice.service';

/**
 * The e-mail domains a backend allows for its users (its `users:allowed-email-domains` configuration, `options.domains`).
 * A backend without that configuration allows every address, and the validator never complains.
 */
@Injectable({providedIn: 'root'})
export class EmailDomainsService {
    private readonly juice = inject(Juice);

    private domains: string[] = [];
    private loading?: Promise<string[]>;
    /** Single addresses the backend was asked about (`users.isEmailApproved`) */
    private readonly approved = new Map<string, boolean>();
    private readonly lookups = new WeakMap<AbstractControl, ReturnType<typeof setTimeout>>();

    /** Reads the allowed domains, once per session; a form validates its e-mail field again after this */
    load(): Promise<string[]> {
        this.loading ??= this.juice
            .request('juicebox:configuration:service', 'getByKey', ['users:allowed-email-domains'])
            .then(result => result?.success ? (result.payload?.options?.domains ?? []) : [])
            .catch(() => []);
        return this.loading.then(domains => this.domains = domains);
    }

    /** `{emailDomain: true}` for an address whose domain is not allowed and that is not approved on its own */
    readonly validator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
        if (!this.domains.length) return null;

        const value = control.value;
        if (!value) return null;

        const domain = String(value).trim().toLowerCase().split('@')[1];
        if (this.domains.some(allowed => domain === allowed.toLowerCase())) return null;
        return this.isApproved(String(value), control) ? null : {emailDomain: true};
    };

    /**
     * Whether an address outside the allowed domains is approved on its own. The list of those never reaches the
     * browser: the backend is asked about the one address, after a pause in typing, and the field is validated again
     * once it is approved. An address not asked about yet counts as not approved; a failed question is asked again.
     */
    private isApproved(email: string, control: AbstractControl): boolean {
        const address = email.trim().toLowerCase();
        const known = this.approved.get(address);
        if (known !== undefined) return known;

        clearTimeout(this.lookups.get(control));
        this.lookups.set(control, setTimeout(async () => {
            try {
                const result = await this.juice.request('users', 'isEmailApproved', [address]);
                if (!result?.success) return;
                const approved = result.payload === true;
                this.approved.set(address, approved);
                if (approved && String(control.value ?? '').trim().toLowerCase() === address) control.updateValueAndValidity();
            } catch {
                // left unknown: asked again on the next edit
            }
        }, 400));
        return false;
    }
}
