import {Component, computed, inject, OnDestroy, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, NavigationCancel, NavigationEnd, NavigationError, Router, RouterOutlet} from '@angular/router';
import {filter} from 'rxjs';
import {TabComponent, TabsComponent} from '../../../../ui-components';
import {AutoLanguagePipe} from '../../../shared/pipes/auto-language.pipe';
import {ConfigurationService} from '../../../shared/services/configuration.service';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {OffersTranslationPipe} from '../i18n/offers.translation';
import {hasAmgShop, OFFERS_URL} from '../offers-shared';
import {OffersService} from '../offers.service';

interface OfferTab {
  route: string;
  label: string;
}

/**
 * An opened offer: its tabs, as the `amgshop` configuration and the staff member's permissions decide, and the open
 * tab, under the offer's name as the page's header. It opens on Details. Each tab reads the offer again for itself.
 */
@Component({
  selector: 'app-offer-details',
  templateUrl: './offer-details.component.html',
  styleUrl: './offer-details.component.scss',
  imports: [RouterOutlet, TabsComponent, TabComponent],
  providers: [OffersTranslationPipe],
})
export class OfferDetailsComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly juicebox = inject(JuiceboxService);
  private readonly offers = inject(OffersService);
  private readonly configuration = inject(ConfigurationService);
  private readonly i18n = inject(OffersTranslationPipe);
  private readonly autoLanguage = new AutoLanguagePipe(this.juicebox);

  /** The offer shown; its tabs are created anew for another one */
  protected readonly offerId = signal<string | null>(null);
  private readonly amg = signal(false);
  protected readonly selectedTabIndex = signal(-1);
  private request = 0;
  /** The permissions the tabs depend on, read once (they are not signals) */
  private readonly visitorsShown = !!this.juicebox.hasPermission('offers:role#visitors');
  // The old tab showed to anyone with the offers role: its permission check named no permission
  private readonly dashboardShown = !!this.juicebox.hasRole('offers:role');

  protected readonly tabs = computed<OfferTab[]>(() => {
    const amg = this.amg();
    const tabs: OfferTab[] = [
      {route: 'offer-details', label: 'details'},
      {route: 'offer-content', label: 'content'},
      {route: 'attributes-offer', label: 'attributes'},
      {route: 'offer-media', label: 'media'},
      {route: 'offer-articles', label: 'articles'},
      ...(amg ? [
        {route: 'amg-contents', label: 'amg-contents'},
        {route: 'vehicles', label: 'vehicles'},
        {route: 'suggested_events', label: 'suggested_events'},
      ] : []),
      ...(this.visitorsShown ? [{route: 'offer-visitors', label: 'visitors'}] : []),
      ...(amg && this.dashboardShown ? [{route: 'amg-dashboard', label: 'amg-dashboard'}] : []),
    ];
    return tabs.map(tab => ({...tab, label: String(this.i18n.transform(tab.label))}));
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const id = params.get('id');
      this.offerId.set(id);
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
    const tab = this.tabs()[index];
    if (tab) void this.router.navigate([tab.route], {relativeTo: this.route});
  }

  /** The `amgshop` configuration, and the offer for the page's header */
  private async load(id: string): Promise<void> {
    const request = ++this.request;
    // Each read stands on its own: a failed offer read still shows AMG's tabs, a failed configuration read the header
    const [amg, result] = await Promise.all([
      hasAmgShop(this.configuration).catch(() => false),
      this.offers.get(id).catch(() => null),
    ]);
    if (request !== this.request) return;
    this.amg.set(amg);
    this.syncTab();
    const offer = result?._id ? result : null;
    // The offer's name over its page, as the other modules' records have theirs
    this.juicebox.setPageHeader(offer
      ? {scope: `${OFFERS_URL}/details/${offer._id}`, title: String(this.autoLanguage.transform(offer.name))}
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
    this.selectedTabIndex.set(this.tabs().findIndex(tab => tab.route === segment));
  }
}
