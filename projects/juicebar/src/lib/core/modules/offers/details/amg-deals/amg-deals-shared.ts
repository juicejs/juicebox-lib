import {formatDate} from '@angular/common';
import {Article} from '../../../articles/articles.types';
import {AmgStateIcon} from '../amg-dashboard/amg-dashboard-shared';
import {DealFilter, ZohoDeal} from './amg-deals.types';

/** The booked states: the whole report and a project ID count by this one set ("|" followed by two spaces) */
export const BOOKED_STATES: readonly string[] = [
  'Gebucht',
  'Komplett abgerechnet',
  'Ohne Anzahlung, Komplett abgerechnet',
  'Vollständige Online Buchungen',
  'Neue Online Buchung',
  'Gebucht |  Mit Anzahlung',
  'Gebucht - Mit Anzahlung',
  'Gebucht |  Ohne Anzahlung',
  'Gebucht - Ohne Anzahlung',
  'Angemahnt',
];

const RESERVED_STATES: readonly string[] = ['Option', 'Qualifikation'];
const STORNO_STATE = 'Storniert';

/** The states each button lists; "All" lists every deal */
const FILTER_STATES: Readonly<Record<Exclude<DealFilter, 'all'>, readonly string[]>> = {
  paid: ['Komplett abgerechnet'],
  booked: ['Gebucht'],
  reserved: RESERVED_STATES,
  new: ['Neue Online Buchung'],
  storno: [STORNO_STATE],
};

/** A deal state's icon; `raw` shows the state as it stands on hover, else through the label dictionary */
export interface DealStateIcon extends AmgStateIcon {
  raw?: boolean;
}

const BOOKED_ORANGE: DealStateIcon = {icon: 'check_box', tone: 'orange'};
const BOOKED_GREEN: DealStateIcon = {icon: 'check_box', tone: 'green'};
const RESERVED: DealStateIcon = {icon: 'help', tone: 'purple'};

/** The icon of a deal's state, as the old page drew it; any other state shows none */
export const DEAL_STATE_ICONS: Readonly<Record<string, DealStateIcon>> = {
  'Neue Online Buchung': {icon: 'calendar_add_on', tone: 'blue', raw: true},
  'Vollständige Online Buchungen': BOOKED_GREEN,
  'Komplett abgerechnet': BOOKED_GREEN,
  'Gebucht |  Mit Anzahlung': BOOKED_ORANGE,
  'Gebucht - Mit Anzahlung': BOOKED_ORANGE,
  'Gebucht |  Ohne Anzahlung': BOOKED_ORANGE,
  'Gebucht - Ohne Anzahlung': BOOKED_ORANGE,
  'Angemahnt': {icon: 'warning', tone: 'navy'},
  'Abgelaufene Option': {icon: 'history', tone: 'navy'},
  'Option': RESERVED,
  'Qualifikation': RESERVED,
  'Storniert': {icon: 'disabled_by_default', tone: 'red'},
};

/** The icon of a product's state in the Deal details dialog; any other state shows none */
export const PRODUCT_STATE_ICONS: Readonly<Record<string, AmgStateIcon>> = {
  'Storniert': {icon: 'disabled_by_default', tone: 'red'},
  'Gebucht': {icon: 'check_box', tone: 'orangered'},
  'Option': {icon: 'help', tone: 'amber'},
};

/** The figures the gauges and the "All", "Reserved" and "Storno" buttons show; a count the report lacks shows nothing */
export interface DealFigures {
  sales: number;
  reserved: number | undefined;
  storno: number | undefined;
}

function placesOf(deal: ZohoDeal): number {
  return Number(deal.places) || 0;
}

/** The deals with a product of the project ID */
export function dealsOfProject(deals: ZohoDeal[], projectId: string): ZohoDeal[] {
  return deals.filter(deal => (deal.products ?? []).some(product => product.project_id === projectId));
}

/** The deals listed: of the project ID chosen, where one is, in the states of the button chosen */
export function dealsListed(deals: ZohoDeal[], filter: DealFilter, projectId: string): ZohoDeal[] {
  const ofProject = projectId ? dealsOfProject(deals, projectId) : deals;
  if (filter === 'all') return ofProject;
  const states = FILTER_STATES[filter];
  return ofProject.filter(deal => states.includes(deal.state ?? ''));
}

/** The report's figures: the total sales of the booked states, "Option" else "Qualifikation", and "Storniert" */
export function reportFigures(states: Record<string, number>): DealFigures {
  return {
    sales: BOOKED_STATES.reduce((total, state) => total + (states[state] || 0), 0),
    reserved: states['Option'] || states['Qualifikation'],
    storno: states[STORNO_STATE],
  };
}

/** A project's figures: the places of its deals in the booked states, in "Option" or "Qualifikation", and in "Storniert" */
export function projectFigures(deals: ZohoDeal[], projectId: string): DealFigures {
  const figures: DealFigures = {sales: 0, reserved: 0, storno: 0};
  for (const deal of dealsOfProject(deals, projectId)) {
    const state = deal.state ?? '';
    if (BOOKED_STATES.includes(state)) figures.sales += placesOf(deal);
    if (RESERVED_STATES.includes(state)) figures.reserved += placesOf(deal);
    if (state === STORNO_STATE) figures.storno += placesOf(deal);
  }
  return figures;
}

/** The project IDs (`projectId` attribute) of the articles, each once */
export function articleProjectIds(articles: Article[]): string[] {
  const ids = articles.map(article => article.attributes?.['projectId']).filter(id => !!id).map(String);
  return [...new Set(ids)];
}

/**
 * The events' stock: the first stock's total of each article of type `event`, of the project ID where one is given;
 * an article without stocks counts 0
 */
export function eventsStock(articles: Article[], projectId?: string): number {
  return articles
    .filter(article => article.type === 'event')
    .filter(article => !projectId || String(article.attributes?.['projectId'] ?? '') === projectId)
    .reduce((total, article) => total + (Number(article.stocks?.[0]?.total) || 0), 0);
}

/** The report's time as the old page wrote it: "05.03.2026. 14:07" */
export function reportTime(updated: string | Date | undefined): string {
  if (!updated) return '';
  const date = new Date(updated);
  if (Number.isNaN(date.getTime())) return '';
  return formatDate(date, 'dd.MM.yyyy. HH:mm', 'en-US');
}

/** A bar of the products' chart */
export interface ChartBar {
  name: string;
  count: number;
}

/** A bar for each product, in the report's order */
export function chartBars(products: Record<string, number> | undefined): ChartBar[] {
  return Object.entries(products ?? {}).map(([name, count]) => ({name, count: Number(count) || 0}));
}
