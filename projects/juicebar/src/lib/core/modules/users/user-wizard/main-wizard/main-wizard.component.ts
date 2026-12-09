import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { User } from '../../models/user.model';
import { UserTranslationPipe } from '../../i18n/user.translation';
import { UsersService } from '../../users.service';
import { JuiceboxService} from '../../../../shared/services/Juicebox.service';
import { TraineesService } from '../../../../shared/services/trainees.service';
import { EmailDomainsService } from '../../../../shared/services/email-domains.service';
import { Trainee } from '../../../../shared/models/trainee.model';
import { PromiseButtonDirective } from '../../../../shared/directives/PromiseButton';
import { injectCustomUserTabs, injectUsersOptions } from '../../users-customization';
import { ListingStateService } from '../../../../shared/components/listing-pane/listing-pane';
import {
    FormFieldComponent, LabelComponent, ErrorComponent, InputDirective,
    AutocompleteComponent, ButtonComponent, CardComponent,
    SelectComponent, OptionComponent
} from '../../../../../ui-components';

@Component({
    selector: 'app-main-user-wizard',
    templateUrl: './main-wizard.component.html',
    styleUrls: ['./main-wizard.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        ReactiveFormsModule,
        UserTranslationPipe,
        PromiseButtonDirective,
        FormFieldComponent, LabelComponent, ErrorComponent, InputDirective,
        AutocompleteComponent, ButtonComponent,
        CardComponent,
        SelectComponent, OptionComponent,
    ],
})
export class MainWizardComponent implements OnInit {

    public userForm: FormGroup;
    public user: User;

    public trainees: Trainee[] = [];
    filteredTrainees: Trainee[] = [];
    readonly emailAutocompleteOptions = signal<Array<{ value: any, label: string }>>([]);
    /** Email of the trainee picked from the list; typing another email unlinks the trainee */
    private selectedTraineeEmail: string | null = null;
    configuration: any;

    public promiseBtn: any;
    public i18n: UserTranslationPipe;

    /** Steps after 'main' that the project added via componentOverrides */
    private readonly extraSteps = injectCustomUserTabs(['user-wizard']);
    private readonly options = injectUsersOptions();
    protected readonly showNickname = !this.options.hiddenFields?.includes('nickname');
    protected readonly createFromTrainees = !!this.options.createFromTrainees;
    protected readonly showLegend = !!this.options.requiredFieldsLegend;
    private readonly emailDomains = inject(EmailDomainsService);
    readonly multipleTabs = this.extraSteps.length > 0;
    private readonly tabPaths = ['main', ...this.extraSteps.map(step => step.route)];

    languages: any[] = [];
    salutations: any[];

    private router = inject(Router);
    private listingState = inject(ListingStateService);
    private route = inject(ActivatedRoute);
    private userService = inject(UsersService);
    private traineesService = inject(TraineesService);
    public juicebox = inject(JuiceboxService);
    private userPipe = inject(UserTranslationPipe);

    constructor() {
      this.i18n = new UserTranslationPipe(this.juicebox);
    }

    async ngOnInit() {
        this.juicebox.navigationEvent({
            location: this.i18n.transform('user'),
            subject: this.i18n.transform('create_user'),
            link: '/main/users'
        });

        this.languages = this.juicebox.getOptions()?.languages.map(l => {
            return {
                code: l.code,
                name: this.userPipe.transform(l.name)
            };
        });

        this.salutations = this.juicebox.getSalutations();

        this.userForm = new FormGroup({
            entity_id: new FormControl(null),
            salutation: new FormControl(this.options.wizardPreselects ? (this.salutations?.[0]?.key ?? null) : ''),
            firstname: new FormControl('', Validators.required),
            email: new FormControl(null, [Validators.required, Validators.email, this.emailDomains.validator]),
            lastname: new FormControl('', Validators.required),
            nickname: new FormControl(''),
            language: new FormControl(this.options.wizardPreselects
                ? (this.juicebox.getOptions()?.default_language || this.languages?.[0]?.code || '')
                : (this.languages ? this.languages[0].code : ''))
        });

        // The backend's allowed e-mail domains, where it has any
        await this.emailDomains.load();
        this.userForm.controls['email'].updateValueAndValidity();

        if (this.createFromTrainees) {
            await this.typed();
            // this.filteredTrainees = this.trainees;
        }
    }

    publish(): any {
        this.userForm.markAllAsTouched();
        if (this.userForm.invalid)
           {
            return new Promise(resolve => setTimeout(resolve, 200));
        }

        this.promiseBtn = (async () => {
            // As in the old wizard, entity_id is only sent for a user created from a trainee
            const { entity_id, ...fields } = this.userForm.value;
            const result = await this.userService.createUser({
                ...fields,
                ...(entity_id ? { entity_id } : {}),
                redirect_url: this.options.redirectToAdminBase
                    ? document.baseURI
                    : window.location.protocol + '//' + window.location.host
            });
            if (result.success) {
                this.userForm.markAsPristine();
                this.juicebox.showToast('success', this.i18n.transform('user_profile_created'));
                // The listing starts afresh, as before, rather than on the page the wizard was opened from
                this.listingState.forget('users');
                await this.router.navigate(this.options.openUserAfterCreate
                    ? ['/main/users/details/' + result.payload._id + '/details-user']
                    : ['/main/users']);
            } else {
                this.juicebox.showToast('error', this.i18n.transform(result.error));
            }
        })();
    }

    async next() {
        const currentPath = this.router.url.split('user-wizard/')[1];
        const currentPathIndex = this.tabPaths.findIndex(path => path === currentPath);
        if (currentPathIndex < 0) {
            return;
        }

        await this.router.navigate(['../', this.tabPaths[currentPathIndex + 1]], { relativeTo: this.route, state: this.userForm.value });
    }

    onSelectChange(selected: any) {
        if (!selected) {
            this.selectedTraineeEmail = null;
            this.userForm.patchValue({
                entity_id: null,
                email: null
            });
            return;
        }

        this.selectedTraineeEmail = selected.email;

        this.userForm.patchValue({
            entity_id: selected._id,
            firstname: selected.firstname,
            lastname: selected.lastname,
            email: selected.email
        });

    }

    addCustomEmail(term: string) {
        return {
            email: term
        };
    }

    getDisplayValue(item: any): string {
        return item.email + ' ' + item.firstname + ' ' + item.lastname;
    }

    displayEmailFn(email: string): string {
        return email || '';
    }

    async typed() {
        const organisationId = this.juicebox.getUserOrganisationId();
        const result = await this.traineesService.fetchAllTraineesWithoutUserProfile(organisationId);

        if (!result.success) return;

        this.trainees = (result.payload ?? []).filter(item => item.email !== null);
        this.filteredTrainees = [...this.trainees];
        this.emailAutocompleteOptions.set(this.buildOptions(this.filteredTrainees));
    }

    private buildOptions(trainees: Trainee[]): Array<{ value: any, label: string }> {
        return trainees.map(t => ({
            value: t,
            label: this.getDisplayValue(t)
        }));
    }

    customSearchEmail(term: string, item: any) {
        if (!term) return true;

        term = term.toLowerCase().trim();

        if (!item?.email) return false;

        const email = item.email.toLowerCase();
        return email.includes(term);
    }

    onSearch(data: any) {
        const searchTerm = (typeof data === 'string' ? data : data?.term)?.trim() || '';

        // The email no longer belongs to the picked trainee, so the new user is not linked to them
        if (this.userForm.value.entity_id && searchTerm !== this.selectedTraineeEmail) {
            this.userForm.patchValue({ entity_id: null });
            this.selectedTraineeEmail = null;
        }

        if (!searchTerm) {
            this.filteredTrainees = [...this.trainees];
        } else {
            this.filteredTrainees = this.trainees.filter(item =>
                this.customSearchEmail(searchTerm, item)
            );
        }

        this.emailAutocompleteOptions.set(this.buildOptions(this.filteredTrainees));
    }

}
