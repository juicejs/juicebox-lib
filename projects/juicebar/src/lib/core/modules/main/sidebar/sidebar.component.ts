import {Component, computed, inject, OnDestroy, OnInit, TemplateRef, ChangeDetectionStrategy, signal, Pipe, PipeTransform} from '@angular/core';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {SidebarItem, SidebarService} from '../../../shared/services/sidebar.service';
import {SocketService} from '../../../shared/services/socket.service';
import {DialogService, materialIconFor, ViewportService} from '../../../../ui-components';
import type {CdkDragDrop} from '@angular/cdk/drag-drop';
import {moveItemInArray} from '@angular/cdk/drag-drop';
import {ImageCroppedEvent, ImageCropperComponent} from 'ngx-image-cropper';
import {MainTranslationPipe} from '../i18n/main.translation';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs/operators';
import {Subscription} from 'rxjs/internal/Subscription';
import {SHARED_IMPORTS} from '../../../shared/shared-imports';


/** A sidebar item's icon: a Font Awesome name (fa-…) becomes its Material icon (`circle` where none), anything else stays */
@Pipe({name: 'matIcon'})
export class MatIconPipe implements PipeTransform {
    transform(fontAwesomeIcon: string): string {
        return materialIconFor(fontAwesomeIcon, 'circle');
    }
}

@Component({
    selector: 'app-sidebar',
    templateUrl: './sidebar.component.html',
    styleUrls: ['./sidebar.component.scss'],
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        RouterLink,
        RouterLinkActive,
        ImageCropperComponent,
        SHARED_IMPORTS,
        MainTranslationPipe,
        MatIconPipe
    ],
    host: {
        '(document:keydown.escape)': 'closeMobile()'
    }
})
export class SidebarComponent implements OnInit, OnDestroy{

    private subscription: Subscription = new Subscription();

    public temp: Array<{label, role, icon, router, index}>
    public roles: Array<{label, role, icon, router, index}>

    protected readonly user = signal<any>(null);

    protected readonly menu = signal<Array<any>>([]);
    protected readonly userName = signal<string>('');
    protected readonly userID = signal<string>('');



    protected readonly userPicture = signal<string | null>(null);
    protected readonly imageChangedEvent = signal<any>('');
    protected readonly croppedImage = signal<any>('');

    public promiseBtn;
    public i18n: MainTranslationPipe;
    public hasAvatars: boolean = false;


    subs = new Subscription();

    private sidebarService = inject(SidebarService);
    private readonly phone = inject(ViewportService).phone;
    /**
     * Collapsed by the top bar's button; a signal, so the sidebar shows it however it was changed. On a phone the
     * sidebar is a drawer, which has no collapse button and always shows the names
     */
    protected readonly collapsed = computed(() => this.sidebarService.sidebarCollapsed() && !this.phone());
    /** The project's number for each module (`sidebarCount`), by sidebar id */
    protected readonly counts = this.sidebarService.counts;
    private socketService = inject(SocketService);
    private router = inject(Router);
    public juicebox = inject(JuiceboxService);
    private dialog = inject(DialogService);

    constructor() {
      this.i18n = new MainTranslationPipe(this.juicebox);

        const juicebox = this.juicebox;
        // TODO check why some users have roles saved as array and some as object
        //  of organisation id with array of roles, now is checking both cases to load modules in sidebar
        this.temp = juicebox.getUser().roles;

        if (this.temp instanceof Array) {
            (<any>this.roles) = this.temp;
        }
        else {
            (<any>this.roles) = Object.values(this.temp)[0];
        }

        this.hasAvatars = this.juicebox.getOptions().avatars;

    }

    onMenuDrop(event: CdkDragDrop<any[]>) {
        if (event.previousIndex !== event.currentIndex) {
            this.menu.update(currentMenu => {
                const updatedMenu = [...currentMenu];
                moveItemInArray(updatedMenu, event.previousIndex, event.currentIndex);
                return updatedMenu;
            });

            // Save the new order to the backend
            const orderMapping = {};
            let i = 0;
            this.menu().forEach(item => { orderMapping[item.role] = i++; });
            this.juicebox.saveSidebarSettings(orderMapping);
        }
    }

    trackByRole(index: number, item: any): any {
        return item.role || index;
    }


    public hasRole(role): boolean {
        for (let rol of this.roles) {
            if (rol.role == role) return true;
        }
        return false
    }

    ngOnInit() {
        // Small screens: close the drawer after navigating. The numbers follow the page changes, unless the project reads them once
        this.subscription.add(
            this.router.events.pipe(filter(e => e instanceof NavigationEnd))
                .subscribe(() => {
                    this.sidebarService.closeMobile();
                    if (this.sidebarService.countsFollowNavigation) void this.sidebarService.refreshCounts();
                })
        );
        this.subscription.add(
            this.sidebarService.toggleSidebar$.subscribe(() => {
                this.collapse();
            })
        );
        this.sidebarService.setSidebarCollapsed(this.juicebox.collapsed);

        this.getUserInfo();
        this.loadSidebarItems();
    }

    private async loadSidebarItems() {
        const visible = await this.sidebarService.getVisibleSidebarItems();
        // stores the visible sidebar items
        this.menu.set(visible);
        void this.sidebarService.refreshCounts();
    }

    ngOnDestroy() {
        this.subs.unsubscribe();
        this.subscription.unsubscribe();
    }

    getUserInfo() {
        const user = this.juicebox.getUser();
        this.user.set(user);
        if (!user) return;

        this.userName.set((user.firstname && user.lastname) ? `${user.firstname} ${user.lastname}` : `${user.email}`);
        this.userID.set(user._id);
        this.userPicture.set(user.attributes && user.attributes.settings && user.attributes.settings.profile_picture ? user.attributes.settings.profile_picture : null);

    }

    fileChangeEvent(event: any): void {
        this.imageChangedEvent.set(event);
    }
    imageCropped(event: ImageCroppedEvent) {
        this.croppedImage.set(event.base64);
    }
    updateProfilePicture(modal) {
        this.promiseBtn = (async () => {
            const result = await this.juicebox.saveUserSettings(this.userID(), {profile_picture: this.croppedImage()})
            if (result.success) {
                this.juicebox.showToast("success", this.i18n.transform('profile_picture_changed'))
                this.userPicture.set(this.croppedImage());
                modal.close();
            } else {
                this.juicebox.showToast("error", this.i18n.transform('profile_picture_change_failed'))
            }
        })();
    }

    protected closeMobile() {
        this.sidebarService.closeMobile();
    }

    public collapse(){
        this.juicebox.collapsed = !this.juicebox.collapsed;
        this.sidebarService.setSidebarCollapsed(this.juicebox.collapsed);
    }

}
