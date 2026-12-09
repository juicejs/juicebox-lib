import { Component, OnInit, ChangeDetectionStrategy, inject, signal, viewChild } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators, ReactiveFormsModule } from '@angular/forms';
import { JuiceboxService } from '../../../../../../shared/services/Juicebox.service';
import { HelperService } from '../../../../../../shared/services/helper.service';
import { UsersService } from '../../../../../users/users.service';
import { DialogService, SelectComponent } from '../../../../../../../ui-components';
import { ConfirmationDialogComponent } from '../../../../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { TotpTwoFaModalComponent, TotpDialogData } from '../../components/totp-two-fa-modal/totp-two-fa-modal.component';
import { MainTranslationPipe } from '../../../../i18n/main.translation';
import { SHARED_IMPORTS } from '../../../../../../shared/shared-imports';
import { BASE_APP_CONFIG } from '../../../../../../../config/base-app.config';
import { PasswordPolicyService } from '../../../../../../shared/password-policy/password-policy.service';
import { PasswordPolicyMessagePipe } from '../../../../../../shared/password-policy/password-policy-message.pipe';

interface IUserSettings {
  language?: string;
  twoFactor?: string;
  country?: string;
}

function passwordValidator(control: AbstractControl): ValidationErrors | null {
  const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*#?&:{}<>+-_()|~]{8,64}$/;
  return typeof control.value === 'string' && regex.test(control.value) ? null : { password: true };
}

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('password')?.value;
  const repeat = group.get('repeatPassword')?.value;
  return pw && repeat && pw !== repeat ? { mismatch: true } : null;
}

@Component({
  selector: 'app-user-profile-details',
  templateUrl: './user-profile-details.component.html',
  styleUrls: ['./user-profile-details.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, SHARED_IMPORTS, MainTranslationPipe, PasswordPolicyMessagePipe]
})
export class UserProfileDetailsComponent implements OnInit {
  private juicebox = inject(JuiceboxService);
  private helper = inject(HelperService);
  private usersService = inject(UsersService);
  private dialog = inject(DialogService);
  private passwordPolicy = inject(PasswordPolicyService);
  protected readonly showWallet = !inject(BASE_APP_CONFIG, { optional: true })?.hideWalletAuthorization;
  private i18n = new MainTranslationPipe(this.juicebox);

  protected readonly user = signal<any>(null);
  protected readonly languages = signal<Array<{ name: string; code: string }>>([]);
  protected readonly twoFactorTypes = signal<Array<any>>([]);
  protected readonly countries = signal<Array<any>>([]);
  protected readonly randomPassword = signal<string>('');
  protected readonly twoFactorApproved = signal<boolean>(false);
  /** As in the old profile: the Details, Password and Settings saves share one running request (only the pressed button spins) */
  protected readonly updatePromise = signal<Promise<unknown> | null>(null);
  private readonly twoFactorSelect = viewChild<SelectComponent>('twoFactorSelect');

  readonly detailsForm = new FormGroup({
    firstname: new FormControl(''),
    lastname: new FormControl(''),
    email: new FormControl({ value: '', disabled: true })
  });

  readonly passwordForm = new FormGroup({
    currentPassword: new FormControl('', Validators.required),
    password: new FormControl('', [Validators.required, passwordValidator]),
    repeatPassword: new FormControl('', [Validators.required, passwordValidator])
  }, passwordMatchValidator);

  readonly settingsForm = new FormGroup({
    language: new FormControl<string | null>(null),
    twoFactor: new FormControl<string | null>(null),
    country: new FormControl<string | null>(null)
  });

  ngOnInit() {
    const u = this.juicebox.getUser();
    this.user.set(u);
    // A project with the backend's password rules (BaseAppConfig.passwordPolicy)
    void this.passwordPolicy.apply(this.passwordForm.controls.password, this.passwordForm.controls.repeatPassword);

    const settings: IUserSettings = u?.attributes?.settings ?? {};

    this.detailsForm.patchValue({
      firstname: u?.firstname ?? '',
      lastname: u?.lastname ?? '',
      email: u?.email ?? ''
    });

    const options = this.juicebox.getOptions();
    this.languages.set(options.languages?.length ? [...options.languages] : []);
    this.twoFactorTypes.set(options.twoFactor?.length ? [...options.twoFactor] : []);
    this.countries.set(options.countries?.length ? [...options.countries] : []);

    this.settingsForm.patchValue({
      language: settings.language ?? null,
      twoFactor: settings.twoFactor ?? null,
      country: settings.country ?? null
    });

    if (!settings.twoFactor) {
      this.twoFactorApproved.set(true);
    }

    this.juicebox.navigationEvent({
      location: this.i18n.transform('user_profile'),
      subject: null,
      // As in the old juicebox: the profile has no page to go back to
      link: null
    });
  }

  /** The shared generator, as the old profile used it */
  generateRandomPassword() {
    const generated = this.helper.generateRandomPassword();
    this.randomPassword.set(generated);
    this.passwordForm.patchValue({ password: generated, repeatPassword: generated });
  }

  saveUserDetails() {
    this.detailsForm.markAllAsTouched();
    if (this.detailsForm.invalid) return;

    this.updatePromise.set((async () => {
      // As in the old profile: the form's value, so the (disabled) email is not sent
      const result = await this.juicebox.updateUser(this.detailsForm.value as any);
      if (result.success) {
        this.detailsForm.markAsPristine();
        this.juicebox.showToast('success', this.i18n.transform('user_details_saved'));
        window.location.reload();
      } else if (result.error) {
        this.juicebox.showToast('error', this.i18n.transform(result.error));
      }
    })());
  }

  changePassword() {
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid) return;

    this.updatePromise.set((async () => {
      const result = await this.juicebox.updatePassword(
        this.passwordForm.value.password,
        this.passwordForm.value.currentPassword
      );
      if (result.success) {
        this.passwordForm.reset();
        this.randomPassword.set('');
        this.juicebox.showToast('success', this.i18n.transform('password_changed'));
      } else {
        this.juicebox.showToast('error', this.i18n.transform('password_change_failed'));
      }
    })());
  }

  saveSettings() {
    this.settingsForm.markAllAsTouched();
    if (this.settingsForm.invalid) return;

    this.updatePromise.set((async () => {
      const u = this.user();
      const result = await this.juicebox.saveUserSettings(u._id, this.settingsForm.value);
      if (result.success) {
        this.settingsForm.markAsPristine();
        this.juicebox.showToast('success', this.i18n.transform('user_settings_saved'));
        const fresh = await this.usersService.getUser(u._id);
        this.user.set(fresh.payload);
        window.location.reload();
      } else {
        this.juicebox.showToast('error', this.i18n.transform('user_settings_not_saved'));
      }
    })());
  }

  async setWalletAddress() {
    const u = this.user();
    await this.juicebox.updateUser({ wallet: u.wallet } as any);
  }

  /**
   * As in the old profile (ng-select `(open)`, by mouse or keyboard): a user who already has 2FA confirms its reset
   * first; the select stays closed until then and opens again afterwards
   */
  onOpen2FADropdown() {
    if (this.twoFactorApproved()) return;

    this.twoFactorSelect()?.close();
    const u = this.user();
    if (u?.attributes?.settings?.twoFactor) {
      const dialogRef = this.dialog.open<ConfirmationDialogComponent, any, boolean>(ConfirmationDialogComponent, {
        data: {
          completeMessage: this.i18n.transform('user_already_has_2fa'),
          action: this.i18n.transform('update'),
          destructive: true
        }
      });
      dialogRef.closed.subscribe(async confirmed => {
        if (!confirmed) return;
        const result = await this.juicebox.resetTwoFactor();
        if (!result?.success) {
          this.juicebox.showToast('error', result?.error);
          return;
        }
        const fresh = await this.usersService.getUser(u._id);
        this.user.set(fresh.payload);
        this.twoFactorApproved.set(true);
        this.twoFactorSelect()?.open();
      });
    }
  }

  on2FAChanged(twoFA: string) {
    if (twoFA !== 'totp') return;

    const dialogRef = this.dialog.open<TotpTwoFaModalComponent, TotpDialogData, { success: boolean }>(TotpTwoFaModalComponent, {
      disableClose: true, closeOnEscape: false,
      data: { user: this.user() }
    });
    dialogRef.closed.subscribe(res => {
      if (!res?.success) {
        this.settingsForm.patchValue({ twoFactor: null });
        return;
      }
      this.twoFactorApproved.set(true);
      this.juicebox.showToast('success', 'Two Factor updated');
    });
  }

  reset2fa() {
    const dialogRef = this.dialog.open<ConfirmationDialogComponent, any, boolean>(ConfirmationDialogComponent, {
      data: {
        completeMessage: this.i18n.transform('question_reset_2fa'),
        action: this.i18n.transform('reset'),
        destructive: true
      }
    });
    dialogRef.closed.subscribe(async confirmed => {
      if (!confirmed) return;
      const result = await this.juicebox.resetTwoFactor();
      if (!result?.success) {
        this.juicebox.showToast('error', result?.error);
        return;
      }
      const u = this.user();
      const fresh = await this.usersService.getUser(u._id);
      this.user.set(fresh.payload);
      this.settingsForm.patchValue({ twoFactor: null });
      this.twoFactorApproved.set(true);
    });
  }

  updateWallet(value: string) {
    this.user.update(u => ({ ...u, wallet: value }));
  }
}
