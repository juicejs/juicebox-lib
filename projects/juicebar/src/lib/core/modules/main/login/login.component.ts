import {Component, computed, DestroyRef, inject, OnInit, ChangeDetectionStrategy, signal} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { DialogService } from '../../../../ui-components';
import { ForgotPasswordComponent } from './forgot-password/forgot-password.component';
import { JuiceboxService} from '../../../shared/services/Juicebox.service';
import { WelcomeMessageComponent } from './welcome-message/welcome-message.component';
import { AutoLanguagePipe} from '../../../shared/pipes/auto-language.pipe';
import { ConfigurationService} from '../../../shared/services/configuration.service';
import { Title } from '@angular/platform-browser';
import { MainTranslationPipe } from '../i18n/main.translation';
import { GlobalTranslationPipe } from '../../../i18n/global.translation';
import { BASE_APP_CONFIG } from '../../../../config/base-app.config';
import { Location } from '@angular/common';
import { lastValueFrom } from 'rxjs';
import {SHARED_IMPORTS} from '../../../shared/shared-imports';
import { BrandService } from '../../../shared/services/brand.service';
import { ThemeService } from '../../../shared/services/theme.service';

@Component({
    selector: 'app-login',
    templateUrl: './login.component.html',
    styleUrls: ['./login.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        ReactiveFormsModule,
        SHARED_IMPORTS,
        MainTranslationPipe
    ]
})
export class LoginComponent implements OnInit {

    loginForm: FormGroup;
    returnUrl: string;
    organisations = signal<Array<{ _id: string, name: string }>>([]);
    version: { frontend: string, backend: string };
    twoFactorAuthTimestamp = signal(0);
    /** Resolved from BaseAppConfig.privacyPolicyLink (translation key or URL) */
    protected privacyPolicyUrl = '';

    errorMessage = signal<string | null>(null);
    org = signal(false);
    legalAgreementUIShown = signal(false);
    legalAgreementValue = signal(false);
    promiseBtn: any;

    organisation: any;

    /** The backend's company logins (GET /auth/sso/providers); none on a backend without them */
    private readonly ssoProviders = signal<Array<{ id: string, enabled?: boolean, verified_domains?: string[] }>>([]);
    private readonly typedEmail = signal('');
    /** The company login that signs in the typed e-mail's domain, or null: the password form stays as it is */
    protected readonly ssoProvider = computed(() => {
        const email = this.typedEmail().trim().toLowerCase();
        const domain = email.includes('@') ? email.split('@').pop() : null;
        if (!domain) return null;
        return this.ssoProviders().find(provider => provider.enabled !== false &&
            (provider.verified_domains || []).some(verified => verified.toLowerCase() === domain)) || null;
    });
    /** The one-time code a company login came back with, kept while the user picks an organisation */
    protected readonly ssoCode = signal<string | null>(null);
    private readonly destroyRef = inject(DestroyRef);

    autoLanguagePipe: AutoLanguagePipe;
    mainTranslationPipe: MainTranslationPipe;

    private titleService = inject(Title);
    private router = inject(Router);
    private location = inject(Location);
    public dialog = inject(DialogService);
    private route = inject(ActivatedRoute);
    private configuration = inject(ConfigurationService);
    private baseConfig = inject(BASE_APP_CONFIG, { optional: true });
    public juicebox = inject(JuiceboxService);
    protected readonly brand = inject(BrandService);
    private themeService = inject(ThemeService);
    /** The project's login picture behind the card (config.theme.loginImage) */
    protected readonly loginBackground = this.brand.loginImage ? `url("${this.brand.loginImage}")` : null;

    constructor() {
      this.autoLanguagePipe = new AutoLanguagePipe(this.juicebox);
      this.mainTranslationPipe = new MainTranslationPipe(this.juicebox);
    }

    async ngOnInit() {
        this.themeService.initFromBrowser();
        this.loginForm = new FormGroup({
            email: new FormControl(null, Validators.required),
            password: new FormControl(null, Validators.required),
            remember: new FormControl(false),
            organisation_id: new FormControl(null),
            two_factor_authorisation_code: new FormControl(null)
        })
        this.loginForm.controls['email'].valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(email => this.typedEmail.set(email || ''));

        // Router path -> browser URL, so apps served under a base href (e.g. /backend/) land inside the app
        this.returnUrl = this.location.prepareExternalUrl(sessionStorage.getItem('postLoginRedirect') || '/');
        sessionStorage.removeItem('postLoginRedirect');
        if (this.juicebox.isLoggedIn()) {
            let redirectUrl;
            if (this.juicebox.getEndPoint().indexOf('localhost') != -1)
                redirectUrl = '/';
            else {
                const juicebox = await this.configuration.getByKey('juicebox');
                if (juicebox?.payload?.options?.redirectUrl)
                    redirectUrl = juicebox.payload.options.redirectUrl;
                else redirectUrl = '/backend/';
            }
            window.location.href = redirectUrl;
        }

        const privacyPolicyLink = this.baseConfig?.privacyPolicyLink ?? 'cse_privacy_policy_link';
        const translatedLink = new GlobalTranslationPipe(this.juicebox).transform(privacyPolicyLink);
        this.privacyPolicyUrl = translatedLink?.startsWith('@') ? privacyPolicyLink : translatedLink;

        this.fetchVersionData();
        this.setTitle();

        void this.fetchSsoProviders();
        // Back from a company login: ?sso_code= or ?sso_error=
        const ssoCode = this.route.snapshot.queryParams['sso_code'];
        const ssoError = this.route.snapshot.queryParams['sso_error'];
        if ((ssoCode || ssoError) && !this.juicebox.isLoggedIn()) {
            window.history.replaceState(null, '', window.location.pathname);
            if (ssoError) this.errorMessage.set(ssoError === 'no_account' ? 'sso_no_account' : 'sso_failed');
            else this.loginWithSso(ssoCode);
        }
    }

    /** A backend without company logins, or one that fails here, leaves the password form exactly as it is */
    private async fetchSsoProviders() {
        try {
            const response = await fetch(this.juicebox.getEndPoint() + '/auth/sso/providers');
            const result = await response.json();
            this.ssoProviders.set(result?.success && Array.isArray(result.payload) ? result.payload : []);
        } catch {
            this.ssoProviders.set([]);
        }
    }

    /** To the identity provider; it comes back to this page with ?sso_code= or ?sso_error= */
    startSso() {
        const provider = this.ssoProvider();
        if (!provider) return;
        window.location.href = this.juicebox.getEndPoint() + '/auth/sso/login?provider=' + encodeURIComponent(provider.id);
    }

    /** Swaps the one-time code for a session; a user with several organisations picks one first */
    loginWithSso(code: string, organisationId?: string) {
        this.ssoCode.set(code);
        this.promiseBtn = (async () => {
            this.errorMessage.set(null);
            const result: any = await this.juicebox.auth('juicebox:sso', { code }, organisationId || null);
            if (!result || !result.success) {
                this.ssoCode.set(null);
                this.org.set(false);
                this.errorMessage.set('sso_failed');
                return;
            }
            if (result.organisations && result.organisations.length) {
                this.org.set(true);
                this.selectLoginOrganisation(result.organisations);
                return;
            }
            if (result.user?.attributes?.settings?.language) {
                this.juicebox.setLanguage(result.user.attributes.settings.language)
            }
            const accepted = await this.showWelcomeDialogue(result.welcomeMessageKey);
            if (accepted) document.location.replace(this.returnUrl);
        })();
    }

    /** The organisations to pick from, starting on the user's default one where the backend names it, else the first */
    private selectLoginOrganisation(organisations: Array<{ _id: string, name: string, isDefault?: boolean }>) {
        this.organisations.set([...organisations]);
        this.organisation = (organisations.find(organisation => organisation.isDefault) || organisations[0])._id;
        this.loginForm.patchValue({ organisation_id: this.organisation });
    }

    private setTitle() {
        this.juicebox.getLocalJsonFile('config.json').then(result => {
            this.titleService.setTitle(result.title);
        }).catch(error => {
            console.log("Warning", "Please set application title in config.json");
        });
    }

    loginJuicEchain(authentication) {
        this.promiseBtn = (async () => {
            const success = await this.juicebox.auth('juicebox:wallet', {
                authentication: authentication
            }, null);

            if ((<any>success).success) {
                if ((<any>success).organisations) {
                    this.org.set(true);
                    this.organisations.set([...(<any>success).organisations]);
                } else {
                    document.location.replace(this.returnUrl);
                }
            }
        })();
    }

    login() {
        this.loginForm.markAllAsTouched();
        if (!this.loginForm.value.email || !this.loginForm.value.password) {
            this.errorMessage.set('fields_required');
            return;
        }
        this.promiseBtn = (async () => {
            this.errorMessage.set(null);

            const result: any = await this.juicebox.auth(
                'juicebox:user',
                {
                    email: this.loginForm.value.email,
                    password: this.loginForm.value.password,
                    remember: this.loginForm.value.remember,
                    legalAgreement: this.legalAgreementValue(),
                },
                this.loginForm.value.organisation_id,
                {
                    code: this.loginForm.value.two_factor_authorisation_code,
                    timestamp: this.twoFactorAuthTimestamp()
                }
            );

            if (!result || !result.success) {
                this.handleError(result.error);
                return;
            }

            if (result.organisations && result.organisations.length) {
                this.org.set(true);
                this.selectLoginOrganisation(result.organisations);
            } else if (result.twoFactor && result.twoFactor.strategy && result.twoFactor.timestamp) {
                //Open field to confirm two factor auth
                this.twoFactorAuthTimestamp.set(result.twoFactor.timestamp);
            }
            else {
                const accepted = await this.showWelcomeDialogue(result.welcomeMessageKey);

                // check if 2fa options are available and redirect user to activate 2fa
                const config = await this.configuration.getByKey("juicebox");
                const options = config.payload.options || {};

                if (accepted && config.success && options.twoFactor && options.twoFactor.length && !result.hasTwoFactor) {
                    localStorage.setItem("2fawarning", this.mainTranslationPipe.transform('set_two_factor'))
                    document.location.replace(this.returnUrl);
                    return;
                }

                if (accepted) document.location.replace(this.returnUrl);
            }
        })();
    }

    loginWithOrg() {
        const ssoCode = this.ssoCode();
        if (ssoCode) {
            if (this.loginForm.value.organisation_id) this.loginWithSso(ssoCode, this.loginForm.value.organisation_id);
            return;
        }

        this.loginForm.markAllAsTouched();
        if (!this.loginForm.value.email || !this.loginForm.value.password || !this.loginForm.value.organisation_id) {
            this.errorMessage.set('fields_required');
            return;
        }

        this.promiseBtn = (async () => {
            this.errorMessage.set(null);

            const result = await this.juicebox.auth('juicebox:user', {
                email: this.loginForm.value.email,
                password: this.loginForm.value.password,
                remember: this.loginForm.value.remember
            }, this.loginForm.value.organisation_id);

            if (result && result.success) {
                if (result.twoFactor && result.twoFactor.strategy && result.twoFactor.timestamp) {
                    //Remove org dropdown
                    this.org.set(false);
                    //Open field to confirm two factor auth
                    this.twoFactorAuthTimestamp.set(result.twoFactor.timestamp);
                } else {
                    if (result.user?.attributes?.settings?.language) {
                        this.juicebox.setLanguage(result.user.attributes.settings.language)
                    }
                    const accepted = await this.showWelcomeDialogue(result.welcomeMessageKey);

                    // check if 2fa options are available and redirect user to activate 2fa
                    const config = await this.configuration.getByKey("juicebox");
                    const options = config.payload.options || {};
                    if (accepted && config.success && options.twoFactor && options.twoFactor.length && !result.hasTwoFactor) {
                        localStorage.setItem("2fawarning", this.mainTranslationPipe.transform('set_two_factor'))
                        document.location.replace(this.returnUrl);
                        return;
                    }

                    if (accepted) document.location.replace(this.returnUrl);
                }
            } else {
                this.handleError(result.error);
            }
        })();
    }

    forgotPassword() {
        const dialogRef = this.dialog.open(ForgotPasswordComponent, { 
            width: '500px',
            disableClose: false
        });
        dialogRef.closed.subscribe(result => {
            if (result) {
                console.log('success');
            }
        });
    }

    fetchVersionData() {
        this.juicebox.getLocalJsonFile('version.json').then(result => {
            this.version = result;
        }).catch(error => {
            this.version = null;
        });
    }


    // COMMENTED: Web3 login functionality disabled
    // private web3ScriptsLoaded = false;
    //
    // private loadWeb3Scripts(): Promise<void> {
    //     if (this.web3ScriptsLoaded) return Promise.resolve();
    //     const sources = [
    //         'https://unpkg.com/web3@1.8.1/dist/web3.min.js',
    //         'https://unpkg.com/web3modal@1.9.5/dist/index.js',
    //         'https://unpkg.com/evm-chains@0.2.0/dist/umd/index.min.js',
    //         'https://unpkg.com/@walletconnect/web3-provider@1.6.6/dist/umd/index.min.js'
    //     ];
    //     return Promise.all(sources.map(src => new Promise<void>((resolve, reject) => {
    //         if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
    //         const s = document.createElement('script');
    //         s.src = src;
    //         s.async = true;
    //         s.onload = () => resolve();
    //         s.onerror = () => reject(new Error(`Failed to load ${src}`));
    //         document.head.appendChild(s);
    //     }))).then(() => { this.web3ScriptsLoaded = true; });
    // }
    //
    // async loginWithWeb3() {
    //     await this.loadWeb3Scripts();
    //     console.log('Creating the token...');
    //     const win: any = this.juicebox.getWindow();
    //
    //     const ethEnabled = async () => {
    //         if (win.ethereum) {
    //             await win.ethereum.request({method: 'eth_requestAccounts'});
    //             // @ts-ignore
    //             win.web3 = new Web3(win.ethereum);
    //             return true;
    //         }
    //         return false;
    //     };
    //     await ethEnabled();
    //
    //
    //     // @ts-ignore
    //     const web3 = win.web3;
    //     const address = await web3.eth.getAccounts();
    //     console.log(address);
    //
    //     const message = 'Web3 login for ' + this.juicebox.getProjectTitle() + '\n' +
    //         'This request will not trigger a blockchain transaction or cost any gas fees.' +
    //         'You will be authorized with your Wallet for 24 hours.\n' +
    //         'Wallet address:\n' + address[0];
    //
    //     await web3.eth.personal.sign(message, address[0], async (error, signature) => {
    //         if (error) {
    //             console.error(error);
    //             return;
    //         }
    //         console.log(`New token created! (${address})`);
    //
    //         const result: any = await this.juicebox.auth(
    //             'juicebox:wallet',
    //             {
    //                 signature: signature,
    //                 message: message
    //             }
    //         );
    //
    //         if (result.success) {
    //             const accepted = await this.showWelcomeDialogue(result.welcomeMessageKey);
    //
    //             // check if 2fa options are available and redirect user to activate 2fa
    //             const config = await this.configuration.getByKey("juicebox");
    //             const options = config.payload.options || {};
    //
    //             if (accepted && config.success && options.twoFactor && options.twoFactor.length && !result.hasTwoFactor) {
    //                 localStorage.setItem("2fawarning", this.mainTranslationPipe.transform('set_two_factor'))
    //                 document.location.replace(this.returnUrl);
    //                 return;
    //             }
    //
    //             if (accepted) document.location.replace(this.returnUrl);
    //         } else {
    //             this.handleError(result.error);
    //             this.errorMessage.set("Web3 Authentication Failed");
    //         }
    //     });
    // }

    async showWelcomeDialogue(welcomeMessageKey): Promise<boolean> {
        const result = await this.configuration.getByKey('juicebox:welcome-message');
        if (result.success && result.payload && result.payload.options && result.payload.options.message) {
            let message;
            if (welcomeMessageKey) {
                message = result.payload.options.message[welcomeMessageKey];
            } else {
                message = this.autoLanguagePipe.transform(result.payload.options.message);
            }
            const dialogRef = this.dialog.open(WelcomeMessageComponent, { 
                disableClose: true, closeOnEscape: false,
                data: { message: message }
            });
            await lastValueFrom(dialogRef.closed, { defaultValue: undefined });
            return true;
        }
        return true;
    }

    private handleError(errMsg: string) {
        const errHandler = this.errorHandler(errMsg);
        errHandler();
    }

    private errorHandler(errMsg: string): () => any {
        if (!errMsg || !this.errorHandlerMap[errMsg]) {
            return this.errorHandlerMap['DEFAULT'];
        }

        return this.errorHandlerMap[errMsg];
    }

    private errorHandlerMap: { [errMsg: string]: () => any } = {
        LEGAL_AGREEMENT_NOT_ACCEPTED: () => {
            this.errorMessage.set('LEGAL_AGREEMENT_NOT_ACCEPTED');
            this.legalAgreementUIShown.set(true);
        },
        DEFAULT: () => {
            this.errorMessage.set('wrong_credentials');
        },
        // WEB3: () => {
        //     this.errorMessage.set('wallet_authorization_failed');
        // }
    }
}
