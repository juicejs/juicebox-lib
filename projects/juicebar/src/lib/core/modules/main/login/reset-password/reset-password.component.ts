import {Component, OnDestroy, OnInit, ChangeDetectionStrategy, inject} from '@angular/core';
import {Subscription} from 'rxjs';
import {ActivatedRoute, Router} from '@angular/router';
import {AbstractControl, FormControl, FormGroup, ValidationErrors, Validators, ReactiveFormsModule} from '@angular/forms';
import {CustomValidators} from '../../../../shared/CustomValidators';
import {HelperService} from '../../../../shared/services/helper.service';
import {JuiceboxService} from '../../../../shared/services/Juicebox.service';
import {GlobalTranslationPipe} from '../../../../i18n/global.translation';
import {SHARED_IMPORTS} from '../../../../shared/shared-imports';
import {ButtonComponent} from '../../../../../ui-components';
import {ThemeService} from '../../../../shared/services/theme.service';
import {PasswordPolicyService} from '../../../../shared/password-policy/password-policy.service';
import {PasswordPolicyMessagePipe} from '../../../../shared/password-policy/password-policy-message.pipe';

@Component({
    selector: 'app-reset-password',
    templateUrl: './reset-password.component.html',
    styleUrls: ['./reset-password.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
    ReactiveFormsModule,
    SHARED_IMPORTS,
    GlobalTranslationPipe,
    ButtonComponent,
    PasswordPolicyMessagePipe
]
})
export class ResetPasswordComponent implements OnInit, OnDestroy {
    public subscription$: Subscription = new Subscription();
    public resetPasswordForm: FormGroup;
    public token;
    public promiseBtn: any;
    minLength = 8;

    randomPassword: string;
    private static passwordValidatorRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*#?&:{}<>+-_()|~]{8,64}$/;

    private route = inject(ActivatedRoute);
    private juicebox = inject(JuiceboxService);
    private helper = inject(HelperService);
    private router = inject(Router);
    private themeService = inject(ThemeService);
    private passwordPolicy = inject(PasswordPolicyService);

    i18n: GlobalTranslationPipe = new GlobalTranslationPipe(this.juicebox);

    private static customPassword(control: AbstractControl): ValidationErrors | null {
        const regex = ResetPasswordComponent.passwordValidatorRegex;
        return (typeof control.value === 'string' && regex.test(control.value)) ? null : { 'password': true };
    }

    ngOnInit() {
        this.themeService.initFromBrowser();
        this.subscription$ = this.route.queryParams.subscribe(async params => {
            this.token = params['token'];

            const result = await this.juicebox
                .forgotPassword('users', 'isForgotPasswordTokenValid', [this.token])
                .catch(() => null);
            if (!result?.success) {
                this.juicebox.showToast("error", 'Invalid token');
                await this.router.navigateByUrl('/');
            }
        });

        this.resetPasswordForm = new FormGroup({
            password: new FormControl(null, [Validators.required, ResetPasswordComponent.customPassword]),
            repeatPassword: new FormControl(null, [Validators.required, ResetPasswordComponent.customPassword])
        }, CustomValidators.passwordMatch);
        // A project with the backend's password rules (BaseAppConfig.passwordPolicy)
        void this.passwordPolicy.apply(this.resetPasswordForm.controls['password'], this.resetPasswordForm.controls['repeatPassword']);

    }

    ngOnDestroy(): void {
        this.subscription$.unsubscribe();
    }

    async resetPassword(): Promise<any> {
        this.resetPasswordForm.markAllAsTouched();
        if (this.resetPasswordForm.invalid) {
            return false;
        }

        this.promiseBtn = (async () => {
            const { password, repeatPassword } = this.resetPasswordForm.value;
            const result = await this.juicebox
                .forgotPassword('users', 'resetPassword', [password, repeatPassword, this.token])
                .catch(() => null);
            if (!result?.success) {
                this.juicebox.showToast("error", result?.error || 'Error');
                await this.helper.pause();
                await this.router.navigateByUrl('/');
                return false;
            }
            this.juicebox.showToast("success", this.i18n.transform('password_changed'));
            await this.helper.pause();
            await this.router.navigateByUrl('/');
            return true;
        })();
    }

    generateRandomPassword() {
        this.randomPassword = this.helper.generateRandomPassword();
        this.resetPasswordForm.controls['password'].patchValue(this.randomPassword);
        this.resetPasswordForm.controls['repeatPassword'].patchValue(this.randomPassword);
    }
}
