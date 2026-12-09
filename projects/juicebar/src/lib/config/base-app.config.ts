import { Provider, EnvironmentProviders, Type, InjectionToken } from '@angular/core';
import { CanActivateFn, Routes } from '@angular/router';
import type { Observable } from 'rxjs';

export interface ModuleConfig {
  path: string;
  component?: () => Promise<Type<any>>;
  loadChildren?: () => Promise<any>;
  guards?: CanActivateFn[];
  navigation?: {
    role: string;
    label: string;
    icon?: string;
  };
}

export interface ComponentOverride {
  /**
   * Route path inside the module, one entry per route level, e.g. `['']` for the users listing or
   * `['details/:id', 'groups-user']` for a user details tab. An existing route gets this component;
   * a path that does not exist yet is added under its parent (e.g. a new tab or wizard step).
   */
  routePath: string[];
  component: Type<any>;
  /**
   * For an added route: show it as a tab on its parent page
   * (users: `['details/:id', …]` tabs and `['user-wizard', …]` wizard steps).
   */
  tab?: ComponentOverrideTab;
}

export interface ComponentOverrideTab {
  /** Translation key or plain text */
  label: string;
  /** Only show the tab when the user has this permission, e.g. `'customers:role#read'` */
  permission?: string;
  /** Only show the tab when the user has this role, e.g. `'pdf:role'` */
  role?: string;
}

export interface ModuleCustomization {
  componentOverrides?: ComponentOverride[];
  /** Extra providers for the module, e.g. services the override components need */
  providers?: Provider[];
}

/** Project-specific behaviour of the users module */
export interface UsersOptions {
  /** Fields this project does not use; hidden in the create wizard, user details and the vendor dialog */
  hiddenFields?: Array<'nickname' | 'department'>;
  /** Fields that cannot be edited on user details */
  readonlyFields?: Array<'email'>;
  /** Hide the password section on user details */
  hidePassword?: boolean;
  /** Hide the organisations tab on user details */
  hideOrganisationsTab?: boolean;
  /** The create wizard picks the email from trainees without a user profile and links the trainee */
  createFromTrainees?: boolean;
  /** The list shows first and last names with a capital at the start of each word ("anna-maria" as "Anna-Maria") */
  properCaseNames?: boolean;
  /**
   * For a backend whose `users.updateUser` leaves the admin flag alone: user details save the Admin switch with
   * `users.setAdmin`, after the other fields, and only when it was changed.
   */
  setAdminSeparately?: boolean;
  /** "* indicates a required field" above the create wizard's and the user details' forms */
  requiredFieldsLegend?: boolean;
  /** The create wizard starts with the first salutation and the system's default language (`default_language`) chosen */
  wizardPreselects?: boolean;
  /**
   * The link in a new user's mail leads back to the admin's own address (`document.baseURI`, e.g.
   * `https://host/backend/`) instead of the host alone: for an admin that is not served at the host's root.
   */
  redirectToAdminBase?: boolean;
  /** After creating a user the wizard opens that user; without it, the list */
  openUserAfterCreate?: boolean;
}

/**
 * A switch a project adds to the users list's filters. While it is on, its search term is part of what the list
 * asks the backend for, e.g. `{property: 'demo', term: 'true', fullText: true, language: false}`.
 */
export interface UsersListingSwitch {
  /** A text of the users module's dictionary, or plain text */
  label: string;
  term: {property: string; term: string; fullText?: boolean; language?: boolean};
  /** Only for some users: answered when the list opens, in an injection context; without it everyone has the switch */
  visible?: () => boolean;
}

export interface UsersCustomization extends ModuleCustomization {
  /**
   * The options, or a function that answers them when a users screen opens: for a project whose systems differ, e.g.
   * by the backend's title. It runs in an injection context, after sign-in, so it can `inject(JuiceboxService)`.
   */
  options?: UsersOptions | (() => UsersOptions);
  /** Switches the project adds next to the list's filters */
  listingSwitches?: UsersListingSwitch[];
}

/** Project-specific behaviour of the exports module */
export interface ExportsOptions {
  /**
   * Filters some users don't see, e.g. Quality Circle's mine-only users:
   * `{filter: 'show_modules', permission: 'modules:role#mine-only', unless: 'modules:role#super-admin'}`.
   * The filter keeps its value; it is only not shown.
   */
  hiddenFilters?: Array<{filter: string; permission: string; unless?: string}>;
  /** An export taking longer is cancelled with a message (Quality Circle: 90000); without it, a download waits */
  downloadTimeoutMs?: number;
}

export interface ExportsCustomization extends ModuleCustomization {
  options?: ExportsOptions;
}

/** Project-specific behaviour of the locations module */
export interface LocationsOptions {
  /** Details tabs this project does not use; they show by default */
  hiddenTabs?: Array<'attributes' | 'documents'>;
  /**
   * Fields beyond the standard ones, as Quality Circle has them: the location's email (stored as attributes.email),
   * accessibility, and coordinates entered by hand (used instead of looking up the address)
   */
  fields?: Array<'email' | 'accessibility' | 'coordinates'>;
  /** Shown under the email field, e.g. what it is used for (a translation key or text) */
  emailHint?: string;
  /** Longest short name the project accepts, e.g. 19 */
  shortNameMaxLength?: number;
  /** The listing's "Show locations" filter: all of them, the user's organisation's (mine) or the others' (public) */
  ownerFilter?: boolean;
  /** Location types (their `value`) that can be archived and unarchived from the listing; none by default */
  archivableTypes?: string[];
  /** Location types (their `value`) that can be deleted from the listing; `['region']` by default */
  deletableTypes?: string[];
}

export interface LocationsCustomization extends ModuleCustomization {
  options?: LocationsOptions;
}

/**
 * Project-specific behaviour of the categories module. As in the old juicebox, the backend's `juicecommerce:categories`
 * configuration also has a say: `allowDelete`, `allowRootDelete`, `showPublic` and `openCategoriesInNewTab`.
 */
export interface CategoriesOptions {
  /** The listing's "Show inactive" switch, as Quality Circle has it: the tree then also has the inactive categories */
  showInactive?: boolean;
  /** Ask before deactivating a category and tell what still uses it (Quality Circle's `category:usage:service`) */
  confirmDeactivation?: boolean;
  /** New subcategories are active unless switched off, as in Quality Circle; the old juicebox made them inactive */
  subcategoriesActive?: boolean;
}

export interface CategoriesCustomization extends ModuleCustomization {
  options?: CategoriesOptions;
}

/** The communications module has no options: its project parts are the backend configuration's */
export type CommunicationsCustomization = ModuleCustomization;

/** A project's look, like the old juicebox themes/<project> folder. Everything is optional: without it the admin is juice orange with the juice logo. */
export interface JuicebarTheme {
  /**
   * The brand colour as hex, like the old theme.scss `$primary` (e.g. '#243088'). Main buttons, the active sidebar item,
   * tabs, links, checkboxes and focus rings use shades of it, worked out for light and dark mode with readable text.
   */
  primary?: string;
  /** Logo in the sidebar and on the login page (a user's organisation logo still replaces it in the sidebar) */
  logo?: string;
  /** Picture behind the login card */
  loginImage?: string;
  /** Browser tab icon */
  favicon?: string;
}

/**
 * The numbers in the sidebar, by the module's sidebar id: 'users', 'exports', 'location', 'categories',
 * 'communications', or a project module's `path`. A module left out, or given null, shows no number.
 */
export type SidebarCounts = Record<string, number | null | undefined>;

/**
 * A project's answer to "which number stands next to each module in the sidebar". It gets the sidebar ids of the
 * modules the user sees and runs in an injection context, so it can `inject()` what it needs to call the project's API.
 */
export type GetSidebarCount = (moduleIds: readonly string[]) => SidebarCounts | Promise<SidebarCounts> | Observable<SidebarCounts>;

export interface SidebarCountConfig {
  getSidebarCount: GetSidebarCount;
  /**
   * When the numbers are read again after the sidebar loaded: after every page change ('navigation', the default),
   * or not at all ('load'); `SidebarService.refreshCounts()` reads them again either way.
   */
  refresh?: 'navigation' | 'load';
}

/**
 * A project's own words for the lib's texts: gets a text's key (as in the dictionaries, e.g. 'occupations') and the
 * language shown (e.g. 'de_DE') and answers the project's text, or nothing to keep the lib's. It is asked for every
 * text of every module, the sidebar's names included, so it should only look the key up.
 */
export type TextOverrides = (key: string, language: string) => string | null | undefined;

export interface BaseAppConfig {
  /** API used in development (`ng serve`). Production reads `url` from config.json instead. */
  apiUrl: string;
  appName: string;
  /** Login authenticator, e.g. 'juicebox:cse:user'. A config.json `authenticator` overrides it in production. */
  authenticator?: string;
  /** Privacy policy link on the login legal agreement: a global translation key or a URL (default 'cse_privacy_policy_link') */
  privacyPolicyLink?: string;
  /**
   * Language of the login page, and after login when neither the user, the project (`default_language`) nor the
   * browser gives one; like `login_language` in the old juicebox setup.json (default 'de_DE')
   */
  loginLanguage?: string;
  /** Colours, logo, login picture and favicon of this project */
  theme?: JuicebarTheme;
  /**
   * 'backend': the rules for a new password (user details, the profile, the reset-password page) are the backend's
   * `users.getPasswordPolicy`, and the field names the rule a password misses. Without it the fields keep the fixed
   * rule: 8 to 64 characters with a lower case letter, an upper case letter and a digit.
   */
  passwordPolicy?: 'backend';
  /** Hides the wallet authorization (Web3 sign-in) cards on the profile and on user details, for a project without wallets */
  hideWalletAuthorization?: boolean;
  /** Other words for some of the lib's texts, e.g. a project that calls occupations "Tasks"; without it every text is the lib's */
  textOverrides?: TextOverrides;
  /** A number next to the modules' names in the sidebar, answered by the project; without it the sidebar shows none */
  sidebarCount?: SidebarCountConfig;
  modules: ModuleConfig[];
  mainRoutes?: ModuleConfig[];
  providers?: (Provider | EnvironmentProviders)[];
}

export const BASE_APP_CONFIG = new InjectionToken<BaseAppConfig>('BASE_APP_CONFIG');
export const USERS_CUSTOMIZATION = new InjectionToken<UsersCustomization>('USERS_CUSTOMIZATION');
export const EXPORTS_CUSTOMIZATION = new InjectionToken<ExportsCustomization>('EXPORTS_CUSTOMIZATION');
export const LOCATIONS_CUSTOMIZATION = new InjectionToken<LocationsCustomization>('LOCATIONS_CUSTOMIZATION');
export const CATEGORIES_CUSTOMIZATION = new InjectionToken<CategoriesCustomization>('CATEGORIES_CUSTOMIZATION');
export const COMMUNICATIONS_CUSTOMIZATION = new InjectionToken<CommunicationsCustomization>('COMMUNICATIONS_CUSTOMIZATION');

/** The configurations module has no options of its own yet */
export type ConfigurationsCustomization = ModuleCustomization;

export const CONFIGURATIONS_CUSTOMIZATION = new InjectionToken<ConfigurationsCustomization>('CONFIGURATIONS_CUSTOMIZATION');

/**
 * Project-specific behaviour of the customers module (the old juicebox `entities`). The old juicebox chose a
 * customer's tabs by the project's title; here the project says which it uses. As there, the backend's `amgshop`
 * configuration also has a say: the calling-number fields, the "Customer group" column and other modules' buttons.
 */
export interface EntitiesOptions {
  /** Details tabs this project does not use; they show by default (Payment for organisations only) */
  hiddenTabs?: Array<'attributes' | 'wallets' | 'push-notifications' | 'payment'>;
  /**
   * Details tabs only some projects use; hidden by default: the customer's files (`media`) and an organisation's
   * API keys (`api-access`, for staff with `superAdmin:role`)
   */
  extraTabs?: Array<'media' | 'api-access'>;
}

export interface EntitiesCustomization extends ModuleCustomization {
  options?: EntitiesOptions;
}

export const ENTITIES_CUSTOMIZATION = new InjectionToken<EntitiesCustomization>('ENTITIES_CUSTOMIZATION');

/** The commerce module has no options of its own: its project-only parts follow the backend's configuration */
export type CommerceCustomization = ModuleCustomization;

export const COMMERCE_CUSTOMIZATION = new InjectionToken<CommerceCustomization>('COMMERCE_CUSTOMIZATION');

/** The Assets entry has no options */
export type AssetsCustomization = ModuleCustomization;

export const ASSETS_CUSTOMIZATION = new InjectionToken<AssetsCustomization>('ASSETS_CUSTOMIZATION');

/**
 * A tab one module adds to a page of another, as the old juicebox's `registerDynamicTab` did: commerce adds Purchases
 * to an opened customer. It shows only where the project has both modules, and stands where that page puts it.
 */
export interface FeatureTab {
  /** The other module's route and the page's path in it, one entry per route level, e.g. `['entities', 'details/:id']` */
  page: string[];
  /** The tab's own path under that page */
  path: string;
  loadComponent: () => Promise<Type<unknown>>;
  /** Translation key of the page's module, or plain text */
  label: string;
  /** Only show the tab when the user has this permission, e.g. `'commerces:role#update'` */
  permission?: string;
  /** Only show the tab when the user has this role */
  role?: string;
}

/** Every tab the project's modules add to other modules' pages (see `FeatureTab`) */
export const FEATURE_TABS = new InjectionToken<FeatureTab[]>('FEATURE_TABS', {factory: () => []});

/** The Dashboard module has no options of its own yet */
export type DashboardCustomization = ModuleCustomization;

export const DASHBOARD_CUSTOMIZATION = new InjectionToken<DashboardCustomization>('DASHBOARD_CUSTOMIZATION');

/** The Articles module has no options of its own yet */
export type ArticlesCustomization = ModuleCustomization;

export const ARTICLES_CUSTOMIZATION = new InjectionToken<ArticlesCustomization>('ARTICLES_CUSTOMIZATION');

/** The Offers module has no options of its own yet */
export type OffersCustomization = ModuleCustomization;

export const OFFERS_CUSTOMIZATION = new InjectionToken<OffersCustomization>('OFFERS_CUSTOMIZATION');

/** The Billboards module has no options of its own yet */
export type BillboardsCustomization = ModuleCustomization;

export const BILLBOARDS_CUSTOMIZATION = new InjectionToken<BillboardsCustomization>('BILLBOARDS_CUSTOMIZATION');

/** The calendar module has no options of its own yet */
export type CalendarCustomization = ModuleCustomization;

export const CALENDAR_CUSTOMIZATION = new InjectionToken<CalendarCustomization>('CALENDAR_CUSTOMIZATION');

export interface JuicebarFeature {
  routes: Routes;
  providers: EnvironmentProviders;
  /** Tabs the module adds to other modules' pages */
  tabs?: FeatureTab[];
}
