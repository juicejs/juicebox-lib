import {AsyncPipe} from '@angular/common';
import {Component, DestroyRef, inject, OnInit, signal, ViewContainerRef, viewChild} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {Router} from '@angular/router';
import {interval} from 'rxjs';
import {ButtonComponent, IconComponent, TooltipDirective} from '../../../ui-components';
import {ConfigurationService} from '../../shared/services/configuration.service';
import {JuiceboxService} from '../../shared/services/Juicebox.service';
import {DashboardService, Widget} from './dashboard.service';
import {DashboardTranslationPipe} from './i18n/dashboard.translation';

/** The first `juicebox:dashboard:widget` configuration, as far as the dashboard reads it */
interface DashboardConfiguration {
  /** The name of a component the project registered (`JuiceboxService.register`) */
  component?: string;
  /** Milliseconds between readings of the widgets */
  refresh?: number;
}

/**
 * The dashboard: the widgets the project's modules added, as cards in the order added, each with a reload icon and,
 * where the widget names an address, opening it on a click (and from the keyboard by its title). The first
 * `juicebox:dashboard:widget` configuration adds a component the project registered after the cards, and reads the
 * widgets again at its `refresh` interval.
 *
 * The texts are shown as HTML through Angular's sanitizer: their markup stays, what could run code (scripts, event
 * attributes, `javascript:` links) and inline styles go. The old page trusted them whole; a module whose text needs
 * more marks it trusted itself (`DomSanitizer.bypassSecurityTrustHtml`), and then it is shown as given.
 */
@Component({
  selector: 'app-dashboard-page',
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
  imports: [AsyncPipe, ButtonComponent, IconComponent, TooltipDirective],
  providers: [DashboardTranslationPipe],
})
export class DashboardPageComponent implements OnInit {
  private readonly dashboard = inject(DashboardService);
  private readonly configuration = inject(ConfigurationService);
  private readonly juicebox = inject(JuiceboxService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = inject(DashboardTranslationPipe);
  /** Where the configured component stands: after the cards */
  private readonly extra = viewChild('extra', {read: ViewContainerRef});

  protected readonly widgets = signal<Widget[]>([]);
  protected readonly reloadLabel = String(this.i18n.transform('reload'));
  private destroyed = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.destroyed = true);
  }

  async ngOnInit(): Promise<void> {
    this.juicebox.navigationEvent({location: this.i18n.transform('dashboard'), subject: '', link: '/main/dashboard'});
    this.widgets.set(await this.dashboard.getWidgets());

    const configured = await this.readConfiguration();
    if (!configured || this.destroyed) return;
    if (configured.component) {
      // A name the project never registered shows nothing; the old page failed on it
      const component = this.juicebox.getTypeFor(configured.component);
      if (component) this.extra()?.createComponent(component);
    }
    if (configured.refresh) {
      interval(configured.refresh)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(async () => this.widgets.set(await this.dashboard.getWidgets()));
    }
  }

  /** Works out the card at `index` again: by its place, since two widgets may share an id */
  protected reload(index: number): void {
    const fresh = this.dashboard.getWidgetAt(index);
    if (fresh) this.widgets.update(widgets => widgets.map((shown, at) => at === index ? fresh : shown));
  }

  protected open(widget: Widget): void {
    if (widget.navigateTo) void this.router.navigateByUrl(widget.navigateTo);
  }

  /** The first configuration; none where there is none or it can't be read (a refusal or a failed request) */
  private async readConfiguration(): Promise<DashboardConfiguration | undefined> {
    try {
      const result = await this.configuration.getBySchema('juicebox:dashboard:widget');
      return result?.success ? result.payload?.[0] : undefined;
    } catch {
      return undefined;
    }
  }
}
