import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { CdkTableModule } from '@angular/cdk/table';
import { UsersService } from '../../users.service';
import { UserTranslationPipe } from '../../i18n/user.translation';
import { GroupsModalComponent } from '../../listing/groups-modal/groups-modal.component';
import { DialogService } from '../../../../../ui-components';
import { JuiceboxService } from '../../../../shared/services/Juicebox.service';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { ConfirmationDialogComponent } from '../../../../shared/components/confirmation-dialog/confirmation-dialog.component';

interface GroupRole {
    role: string;
    permissions: Record<string, boolean>;
}

/** A group the user has in the organisation shown */
interface UserGroup {
    key: string;
    name: string;
    roles: GroupRole[];
}

interface GroupOption {
    key: string;
    name: string;
    /** The user already has it in the organisation shown */
    disabled: boolean;
}

interface GroupRow {
    group: UserGroup;
    /** What the group grants: each role with the permissions it switches on */
    roles: Array<{ role: string; permissions: string }>;
}

/**
 * A user's Groups tab, as in the old juicebox: the groups the user has in one of their organisations, with what each
 * grants; a group is added from the picker and removed from its row.
 */
@Component({
    selector: 'app-groups-user',
    styleUrls: ['./groups-user.component.scss'],
    templateUrl: './groups-user.component.html',
    imports: [CdkTableModule, SHARED_IMPORTS, UserTranslationPipe]
})
export class GroupsUserComponent implements OnInit {

    private readonly juicebox = inject(JuiceboxService);
    private readonly userService = inject(UsersService);
    private readonly route = inject(ActivatedRoute);
    private readonly dialog = inject(DialogService);
    private readonly pipe = inject(UserTranslationPipe);
    private readonly destroyRef = inject(DestroyRef);

    private userId = '';

    protected readonly organisations = signal<Array<{ _id: string; name: string }>>([]);
    protected readonly selectedOrganisation = signal<string>('');
    protected readonly groups = signal<GroupOption[]>([]);
    protected readonly selectedGroup = signal<string | null>(null);
    protected readonly rows = signal<GroupRow[]>([]);
    protected readonly loading = signal(false);
    protected readonly addPromise = signal<Promise<unknown> | null>(null);

    protected readonly displayedColumns = ['name', 'roles', 'actions'];

    ngOnInit() {
        this.route.parent.params.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(async params => {
            const result = await this.userService.getUser(params['id']);
            if (!result.success) return;

            this.userId = result.payload._id;
            await this.loadUserGroups();
        });
    }

    /** The user's groups in an organisation (their first without one), and which groups can still be added there */
    private async loadUserGroups(organisationId?: string): Promise<void> {
        this.loading.set(true);
        try {
            const groupsResult = await this.userService.getAllGroups();
            const allGroups: UserGroup[] = groupsResult.success ? groupsResult.payload ?? [] : [];

            const organisationsResult = await this.juicebox.getOrganisations(this.userId);
            if (!organisationsResult.payload?.length) {
                this.rows.set([]);
                return;
            }
            this.organisations.set(organisationsResult.payload);
            const selected = organisationId ?? organisationsResult.payload[0]._id;
            this.selectedOrganisation.set(selected);

            const userGroupsResult = await this.userService.getUserGroups(this.userId);
            const userGroups: UserGroup[] = (userGroupsResult.success && userGroupsResult.payload?.groups?.[selected]) || [];

            this.groups.set(allGroups.map(group => ({
                key: group.key,
                name: group.name,
                disabled: userGroups.some(userGroup => userGroup.key === group.key)
            })));
            this.rows.set(userGroups.map(group => ({ group, roles: this.groupRoles(group) })));
        } finally {
            this.loading.set(false);
        }
    }

    private groupRoles(group: UserGroup): Array<{ role: string; permissions: string }> {
        return (group.roles ?? []).map(role => ({
            role: role.role,
            permissions: Object.keys(role.permissions ?? {}).filter(key => role.permissions[key]).join(', ')
        }));
    }

    protected async organisationChanged(organisationId: string) {
        this.rows.set([]);
        await this.loadUserGroups(organisationId);
    }

    protected addGroup() {
        this.addPromise.set((async () => {
            const groupKey = this.selectedGroup();
            try {
                const result = await this.userService.addGroupToUser(groupKey, this.userId, this.selectedOrganisation());
                if (!result.success) {
                    if (result.error) {
                        const translated: string = this.pipe.transform(result.error);
                        // Only an error the dictionary has a text for is shown
                        if (!translated.startsWith('@')) {
                            this.juicebox.showToast('error', this.pipe.transform('error'), translated);
                        }
                    }
                    return;
                }
                this.juicebox.showToast('success', this.pipe.transform('success'),
                    this.pipe.transform('successfully_added') + ' ' + groupKey, { timeOut: 1000 });
            } catch {
                this.juicebox.showToast('error', this.pipe.transform('error'), this.pipe.transform('error_adding_group_to_user'));
            }

            await this.loadUserGroups(this.selectedOrganisation());
            this.selectedGroup.set(null);
        })());
    }

    protected deleteGroup(group: UserGroup) {
        const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
            disableClose: true, closeOnEscape: false,
            data: {
                subject: this.pipe.transform('group') + ': ' + group.name,
                action: this.pipe.transform('remove'),
                destructive: true
            }
        });
        dialogRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(async confirmed => {
            if (!confirmed) return;
            const result = await this.userService.deleteGroupFromUser(group.key, this.userId, this.selectedOrganisation());
            if (!result.success) {
                this.juicebox.showToast('error', 'Error', result.error);
                return;
            }

            this.juicebox.showToast('success', this.pipe.transform('success'),
                this.pipe.transform('successfully_deleted') + ' ' + group.name, { timeOut: 1000 });
            await this.loadUserGroups(this.selectedOrganisation());
            this.selectedGroup.set(null);
        });
    }

    /** The editor of the groups themselves; afterwards the tab is read again, from the user's first organisation */
    protected openGroupEditor() {
        const dialogRef = this.dialog.open(GroupsModalComponent, {
            width: '1200px',
            maxWidth: '90vw',
            disableClose: true
        });
        dialogRef.closed.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            if (this.userId) void this.loadUserGroups();
        });
    }
}
