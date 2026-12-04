import {Component, inject, OnDestroy, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, NavigationCancel, NavigationEnd, NavigationError, Router, RouterOutlet} from '@angular/router';
import {filter} from 'rxjs';
import {TabComponent, TabsComponent} from '../../../../ui-components';
import {AutoLanguagePipe} from '../../../shared/pipes/auto-language.pipe';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {BILLBOARDS_URL} from '../billboards-shared';
import {BillboardsService} from '../billboards.service';
import {BillboardsTranslationPipe} from '../i18n/billboards.translation';

interface BillboardTab {
  route: string;
  label: string;
}

/**
 * An opened billboard: its tabs, as the staff member's permissions decide, and the open tab, under the billboard's
 * title as the page's header. It opens on Details. Each tab reads the billboard again for itself. The Header and
 * Opening times pages open under it by their addresses, without a tab of their own.
 */
@Component({
  selector: 'app-billboard-details',
  templateUrl: './billboard-details.component.html',
  styleUrl: './billboard-details.component.scss',
  imports: [RouterOutlet, TabsComponent, TabComponent],
  providers: [BillboardsTranslationPipe],
})
export class BillboardDetailsComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly juicebox = inject(JuiceboxService);
  private readonly billboards = inject(BillboardsService);
  private readonly i18n = inject(BillboardsTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  /** The billboard shown; its tabs are created anew for another one */
  protected readonly billboardId = signal<string | null>(null);
  protected readonly selectedTabIndex = signal(-1);
  private request = 0;

  /**
   * The tabs, in the old order; Articles and Offers only for the permissions the old tabs checked. The permissions are
   * read once, as the page opens (they are not signals).
   */
  protected readonly tabs: readonly BillboardTab[] = [
    {route: 'details-billboards', label: 'details'},
    {route: 'content-billboards', label: 'content'},
    ...(this.juicebox.hasPermission('billboards:role#article') ? [{route: 'articles-billboards', label: 'articles-billboards'}] : []),
    ...(this.juicebox.hasPermission('offers:role#create') ? [{route: 'events-billboards', label: 'events-billboards'}] : []),
    {route: 'media-billboards', label: 'media'},
  ].map(tab => ({...tab, label: String(this.i18n.transform(tab.label))}));

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const id = params.get('id');
      this.billboardId.set(id);
      if (id) void this.load(id);
    });
    // Also after a navigation that did not happen (a leave question answered Cancel): the tab clicked is unmarked again
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd || event instanceof NavigationCancel || event instanceof NavigationError),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.syncTab());
    this.syncTab();
  }

  protected onTabChange(index: number): void {
    // The tab marked follows the click, so that syncing back to the tab shown is a change the tab row sees
    this.selectedTabIndex.set(index);
    const tab = this.tabs[index];
    if (tab) void this.router.navigate([tab.route], {relativeTo: this.route});
  }

  /** The billboard, for the page's header: its title, none where it cannot be read */
  private async load(id: string): Promise<void> {
    const request = ++this.request;
    const result = await this.billboards.get(id).catch(() => null);
    if (request !== this.request) return;
    const billboard = result?.success ? result.payload : null;
    // The billboard's title over its page, as the other modules' records have theirs
    this.juicebox.setPageHeader(billboard?._id
      ? {scope: `${BILLBOARDS_URL}/details/${billboard._id}`, title: String(this.autoLanguage.transform(billboard.title))}
      : null);
  }

  ngOnDestroy(): void {
    // A late answer sets no header once the page is gone
    this.request++;
    this.juicebox.setPageHeader(null);
  }

  /** The tab of the route shown, also when it was opened by its address; none for a page no tab leads to */
  private syncTab(): void {
    const segment = this.route.snapshot.firstChild?.url[0]?.path;
    this.selectedTabIndex.set(this.tabs.findIndex(tab => tab.route === segment));
  }
}
