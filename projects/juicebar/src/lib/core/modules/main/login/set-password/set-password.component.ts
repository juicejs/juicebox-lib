import {Component, DestroyRef, inject, OnInit, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router} from '@angular/router';
import {AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators} from '@angular/forms';
import {CustomValidators} from '../../../../shared/CustomValidators';
import {HelperService} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {GlobalTranslationPipe} from '../../../../i18n/global.translation';
import {SHARED_IMPORTS} from '../../../../shared/shared-imports';
import {ButtonComponent} from '../../../../../ui-components';
import {ThemeService} from '../../../../shared/services/theme.service';
import {PasswordPolicyService} from '../../../../shared/password-policy/password-policy.service';
import {PasswordPolicyMessagePipe} from '../../../../shared/password-policy/password-policy-message.pipe';

/** The fixed rule of the admin's password fields, where the project has no rules from the backend */
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*#?&:{}<>+-_()|~]{8,64}$/;

function fixedPasswordRule(control: AbstractControl): ValidationErrors | null {
    return typeof control.value === 'string' && PASSWORD_REGEX.test(control.value) ? null : {password: true};
}

/**
 * Where the link of an invitation mail leads (`set-password/:hash`): the invited user sets a password, which
 * activates the account, and goes on to the login. For a backend that invites users this way
 * (`users.isActivationHashValid`, `users.activateUser`); nobody has a session here.
 */
@Component({
    selector: 'app-set-password',
    templateUrl: './set-password.component.html',
    styleUrls: ['../reset-password/reset-password.component.scss'],
    imports: [ReactiveFormsModule, SHARED_IMPORTS, GlobalTranslationPipe, ButtonComponent, PasswordPolicyMessagePipe]
})
export class SetPasswordComponent implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly juicebox = inject(JuiceboxService);
    private readonly helper = inject(HelperService);
    private readonly themeService = inject(ThemeService);
    private readonly passwordPolicy = inject(PasswordPolicyService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly i18n = new GlobalTranslationPipe(this.juicebox);

    private hash = '';

    protected readonly setPasswordForm = new FormGroup({
        password: new FormControl<string | null>(null, [Validators.required, fixedPasswordRule]),
        repeatPassword: new FormControl<string | null>(null, [Validators.required, fixedPasswordRule])
    }, CustomValidators.passwordMatch);
    protected readonly savePromise = signal<Promise<unknown> | false>(false);
    protected readonly randomPassword = signal('');

    ngOnInit(): void {
        this.themeService.initFromBrowser();
        this.route.params.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(async params => {
            this.hash = params['hash'];

            const result = await this.juicebox.forgotPassword('users', 'isActivationHashValid', [this.hash]).catch(() => null);
            if (!result?.success) {
                // An account that signs in with a company login has no password to set
                const key = result?.error === 'sso_required' ? 'sso_required' : 'invalid_activation_link';
                this.juicebox.showToast('error', this.i18n.transform(key));
                await this.router.navigateByUrl('/');
            }
        });

        // A project with the backend's password rules (BaseAppConfig.passwordPolicy)
        void this.passwordPolicy.apply(this.setPasswordForm.controls.password, this.setPasswordForm.controls.repeatPassword);
    }

    protected setPassword(): void {
        this.setPasswordForm.markAllAsTouched();
        if (this.setPasswordForm.invalid) return;

        this.savePromise.set((async () => {
            const {password, repeatPassword} = this.setPasswordForm.value;
            const result = await this.juicebox
                .forgotPassword('users', 'activateUser', [this.hash, password, repeatPassword])
                .catch(() => null);
            if (!result?.success) {
                this.juicebox.showToast('error', this.serverError(result?.error || 'invalid_activation_link'));
                return;
            }

            this.juicebox.showToast('success', this.i18n.transform('password_changed'));
            await this.helper.pause();
            await this.router.navigateByUrl('/login');
        })());
    }

    /** The backend's refusal as text; a password rule's text gets the policy's lengths */
    private serverError(error: string): string {
        const policy = this.passwordPolicy.policy();
        return this.i18n.transform(error)
            .replace('{min}', String(policy.minLength))
            .replace('{max}', String(policy.maxLength));
    }

    protected generateRandomPassword(): void {
        const generated = this.helper.generateRandomPassword();
        this.randomPassword.set(generated);
        this.setPasswordForm.patchValue({password: generated, repeatPassword: generated});
    }
}
