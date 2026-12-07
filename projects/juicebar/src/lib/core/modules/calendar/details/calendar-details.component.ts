import {Component, inject, OnDestroy, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, NavigationCancel, NavigationEnd, NavigationError, Router, RouterOutlet} from '@angular/router';
import {filter} from 'rxjs';
import {TabComponent, TabsComponent} from '../../../../ui-components';
import {JuiceboxService} from '../../../shared/services/Juicebox.service';
import {setCalendarPageHeader} from '../calendar-shared';
import {CalendarService} from '../calendar.service';
import {CalendarTranslationPipe} from '../i18n/calendar.translation';

interface CalendarTab {
  route: string;
  label: string;
}

/**
 * An opened calendar: its tabs and the open tab, under the calendar's name as the page's header (the old page had no
 * header; added on the owner's ruling of 2026-12-04). It opens on Options. Each tab reads the calendar again for itself
 * and sets "Calendar (<name>)".
 */
@Component({
  selector: 'app-calendar-details',
  templateUrl: './calendar-details.component.html',
  styleUrl: './calendar-details.component.scss',
  imports: [RouterOutlet, TabsComponent, TabComponent],
  providers: [CalendarTranslationPipe],
})
export class CalendarDetailsComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly juicebox = inject(JuiceboxService);
  private readonly calendars = inject(CalendarService);
  private readonly i18n = inject(CalendarTranslationPipe);

  /** The calendar shown; its tabs are created anew for another one */
  protected readonly calendarId = signal<string | null>(null);
  protected readonly selectedTabIndex = signal(-1);
  private request = 0;

  /** The tabs, in the old order, shown to every staff member who can open the module */
  protected readonly tabs: readonly CalendarTab[] = [
    {route: 'calendar', label: 'view'},
    {route: 'update', label: 'options'},
    {route: 'bookings', label: 'bookings'},
    {route: 'schedule', label: 'schedule'},
    {route: 'exceptions', label: 'exceptions'},
  ].map(tab => ({...tab, label: String(this.i18n.transform(tab.label))}));

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const id = params.get('id');
      this.calendarId.set(id);
      if (id) void this.load(id);
    });
    // Also after a navigation that did not happen: the tab clicked is unmarked again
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

  /** The calendar, for the page's header: its name, none where it cannot be read */
  private async load(id: string): Promise<void> {
    const request = ++this.request;
    const result = await this.calendars.get(id).catch(() => null);
    if (request !== this.request) return;
    setCalendarPageHeader(this.juicebox, result?.success ? result.payload ?? null : null);
  }

  ngOnDestroy(): void {
    // A late answer sets no header once the page is gone
    this.request++;
    this.juicebox.setPageHeader(null);
  }

  /** The tab of the route shown, also when it was opened by its address */
  private syncTab(): void {
    const segment = this.route.snapshot.firstChild?.url[0]?.path;
    this.selectedTabIndex.set(this.tabs.findIndex(tab => tab.route === segment));
  }
}
