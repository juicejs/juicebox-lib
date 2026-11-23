import {Injectable} from '@angular/core';

/**
 * A widget a project's module adds to the dashboard. The names and types are the old juicebox's public contract, kept
 * as they were so the projects' modules compile unchanged; a text is given as it is or worked out by the module when
 * the widget is shown (and may take a while).
 */
export interface WidgetData {
  id: string;
  header: string | number | (() => any);
  body: Array<{label?: string | (() => any); value: string | number | (() => any)}>;
  footer: string | number | (() => any);
  /** Kept for the modules that set it; the old dashboard could not show it, and the widget shows as any other */
  template?: string;
  /** An address the card opens when it is clicked */
  navigateTo?: string;
  /** The colour that underlines the header */
  color?: any;
}

/** A widget as the dashboard shows it: each text worked out (a promise), as the old juicebox's `Widget` */
export interface Widget {
  id: string;
  header: any;
  body: Array<any>;
  footer: any;
  template?: string;
  navigateTo?: string;
  color?: any;
}

/**
 * The dashboard's widgets. A project's module adds its own with `addWidget`, as in the old juicebox; the dashboard
 * works out their texts each time it shows them.
 */
@Injectable({providedIn: 'root'})
export class DashboardService {
  private data: WidgetData[] = [];

  /** Adds a widget after those already there */
  addWidget(widgetData: WidgetData): void {
    this.data = [...this.data, widgetData];
  }

  /** The widgets, in the order they were added, their texts worked out anew */
  async getWidgets(): Promise<Widget[]> {
    return this.data.map(widget => this.processWidget(widget));
  }

  /** The first widget with this id, its texts worked out anew; as in the old juicebox, an unknown id throws */
  getWidget(id: string): Widget {
    return this.processWidget(this.data.find(widget => widget.id === id)!);
  }

  /**
   * The widget at `index` in the order added, its texts worked out anew: what a card's reload icon shows, since two
   * modules may give their widgets the same id (the old finances and planning modules both use `finances`)
   */
  getWidgetAt(index: number): Widget | null {
    const widget = this.data[index];
    return widget ? this.processWidget(widget) : null;
  }

  private processWidget(widgetData: WidgetData): Widget {
    return {
      id: widgetData.id,
      header: this.processValue(widgetData.header),
      footer: this.processValue(widgetData.footer),
      color: widgetData.color,
      body: (widgetData.body ?? []).map(row => ({label: this.processValue(row.label), value: this.processValue(row.value)})),
      template: widgetData.template,
      navigateTo: widgetData.navigateTo,
    };
  }

  private async processValue(value: unknown): Promise<unknown> {
    return typeof value === 'function' ? value() : value;
  }
}
