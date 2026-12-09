import { Component, inject, OnInit, ChangeDetectionStrategy, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { UsersService } from '../../users.service';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators, ReactiveFormsModule } from '@angular/forms';
import { UserTranslationPipe } from '../../i18n/user.translation';
import { CustomValidators} from '../../../../shared/CustomValidators';
import { HelperService} from '../../../../shared/services/helper.service';
import { JuiceboxService} from '../../../../shared/services/Juicebox.service';
import { ConfirmationDialogComponent} from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { DialogService } from '../../../../../ui-components';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { injectUsersOptions } from '../../users-customization';
import { BASE_APP_CONFIG } from '../../../../../config/base-app.config';
import { EmailDomainsService } from '../../../../shared/services/email-domains.service';
import { PasswordPolicyService } from '../../../../shared/password-policy/password-policy.service';
import { PasswordPolicyMessagePipe } from '../../../../shared/password-policy/password-policy-message.pipe';

@Component({
    selector: 'app-details-user',
    templateUrl: './details-user.component.html',
    styleUrls: ['./details-user.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
    ReactiveFormsModule,
    SHARED_IMPORTS,
    UserTranslationPipe,
    PasswordPolicyMessagePipe
]
})
export class DetailsUserComponent implements OnInit {

    protected readonly user = signal<any>(null);
    protected readonly userForm = signal<FormGroup | null>(null);
    protected readonly passwordForm = signal<FormGroup | null>(null);
    protected readonly walletCtrl = new FormControl<string>('');
    protected readonly updatePromise = signal<Promise<any> | null>(null);
    protected readonly passwordPromise = signal<Promise<any> | null>(null);
    protected readonly walletPromise = signal<Promise<any> | null>(null);
    protected readonly randomPassword = signal('');
    private readonly options = injectUsersOptions();
    protected readonly showNickname = !this.options.hiddenFields?.includes('nickname');
    protected readonly showDepartment = !this.options.hiddenFields?.includes('department');
    protected readonly readonlyEmail = !!this.options.readonlyFields?.includes('email');
    protected readonly showPassword = !this.options.hidePassword;
    protected readonly showLegend = !!this.options.requiredFieldsLegend;
    protected readonly showWallet = !inject(BASE_APP_CONFIG, { optional: true })?.hideWalletAuthorization;
    private readonly setAdminSeparately = !!this.options.setAdminSeparately;
    protected readonly languages = signal<any[]>([]);

    private static passwordValidatorRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*#?&:{}<>+-_()|~]{8,64}$/;
    public minLength = 8;

    private route = inject(ActivatedRoute);
    private userService = inject(UsersService);
    private helper = inject(HelperService);
    public juicebox = inject(JuiceboxService);
    private dialog = inject(DialogService);
    /** Permissions don't change within a session, so they're read once */
    protected readonly isSuperAdmin = !!this.juicebox.hasPermission('users:role#super-admin');
    private userPipe = inject(UserTranslationPipe);
    private passwordPolicy = inject(PasswordPolicyService);
    private emailDomains = inject(EmailDomainsService);

    private static customPassword(control: AbstractControl): ValidationErrors | null {
        const regex = DetailsUserComponent.passwordValidatorRegex;
        return (typeof control.value === 'string' && regex.test(control.value)) ? null : { 'password': true };
    }

    async ngOnInit() {
        const id = this.route.parent.snapshot.params['id'];
        const result = await this.userService.getUser(id);
        const userData = result.payload;

        this.user.set(userData);
        this.walletCtrl.setValue(userData.wallet ?? '');
        // The backend's allowed e-mail domains, where it has any
        await this.emailDomains.load();

        this.userForm.set(new FormGroup({
            salutation: new FormControl(userData.salutation ?? null),
            firstname: new FormControl(userData.firstname ?? null, Validators.required),
            lastname: new FormControl(userData.lastname ?? null, Validators.required),
            email: new FormControl(userData.email ?? null, [Validators.email, Validators.required, this.emailDomains.validator]),
            nickname: new FormControl(userData.nickname ?? null, Validators.nullValidator),
            department: new FormControl(userData.department ?? null),
            language: new FormControl(userData.attributes?.settings?.language ?? null),
            active: new FormControl(userData.active ?? null),
            admin: new FormControl(userData.attributes?.admin ?? null),
        }));

        this.passwordForm.set(new FormGroup({
            password: new FormControl('', [Validators.required, DetailsUserComponent.customPassword]),
            repeatPassword: new FormControl('', [Validators.required, DetailsUserComponent.customPassword])
        }, CustomValidators.passwordMatch));
        // A project with the backend's password rules (BaseAppConfig.passwordPolicy)
        void this.passwordPolicy.apply(this.passwordForm().controls['password'], this.passwordForm().controls['repeatPassword']);

        this.languages.set(this.juicebox.getOptions()?.languages.map(l => ({
            code: l.code,
            name: this.userPipe.transform(l.name)
        })));

        this.userForm().markAsPristine();
    }

    change() {
        const form = this.userForm();
        form.markAllAsTouched();
        if (form.invalid) return;

        this.updatePromise.set((async () => {
            // Where the admin flag has its own call, updateUser goes without it
            const { admin, ...withoutAdmin } = form.value;
            const result = await this.userService.updateUser(this.user()._id, this.setAdminSeparately ? withoutAdmin : form.value);
            if (!result.success) {
                this.juicebox.showToast('error', this.accountChangeError(result.error));
                return;
            }
            if (this.setAdminSeparately && form.get('admin')?.dirty) {
                const adminResult = await this.userService.setAdmin(this.user()._id, !!admin);
                if (!adminResult?.success) {
                    this.juicebox.showToast('error', this.userPipe.transform(adminResult?.error));
                    return;
                }
            }
            form.markAsPristine();
            this.juicebox.showToast('success', this.userPipe.transform('user_profile_updated'));
        })());
    }

    async changePassword() {
        const form = this.passwordForm();
        if (form.invalid) return;

        this.passwordPromise.set((async () => {
            const result = await this.userService.updatePassword(this.user()._id, form.value.password);
            if (result.success) {
                this.juicebox.showToast('success', this.userPipe.transform('password_changed'));
                form.markAsPristine();
                this.randomPassword.set('');
                form.controls['password'].setValue('');
                form.controls['repeatPassword'].setValue('');
                form.markAsUntouched();
                return;
            }
            if (!result.success && result.error) {
                this.juicebox.showToast('error', this.accountChangeError(result.error));
            }
        })());
    }

    /**
     * A backend answers a profile or password change with `not_allowed` when the account also belongs to an
     * organisation outside the session's scope; that gets its own text. Any other error is its own key.
     */
    private accountChangeError(error: string): string {
        return this.userPipe.transform(error === 'not_allowed' ? 'account_change_not_allowed' : error);
    }

    generateRandomPassword() {
        const pwd = this.helper.generateRandomPassword();
        this.randomPassword.set(pwd);
        this.passwordForm().controls['password'].patchValue(pwd);
        this.passwordForm().controls['repeatPassword'].patchValue(pwd);
    }

    resetTwoFactor() {
        const currentUser = this.user();
        if (!currentUser?.attributes?.settings?.twoFactor && this.juicebox.hasPermission('users:role#super-admin')) {
            return;
        }

        const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
            data: { action: 'reset', subject: 'User two factor', destructive: true }
        });
        dialogRef.closed.subscribe(async (dialogResult) => {
            if (!dialogResult) return;
            const result = await this.userService.resetTwoFactor(currentUser._id);
            if (!result?.success) {
                this.juicebox.showToast('error', result.error);
                return;
            }
            const updated = await this.userService.getUser(currentUser._id);
            this.user.set(updated.payload);
        });
    }

    async setWalletAddress() {
        this.walletPromise.set(this.userService.updateUser(this.user()._id, {
            wallet: this.walletCtrl.value
        }));
    }
}
