/**
 * JUICEBAR ANGULAR LIBRARY
 *
 * IMPORTANT: To use this library, you must import the styles in your consuming application:
 *
 * Method 1 - Add to your app's styles.scss:
 * @import '~juicebar/styles';
 *
 * Method 2 - Add to your angular.json styles array:
 * "styles": ["node_modules/juicebar/styles.scss", "src/styles.scss"]
 *
 * This includes Material Design theme, utility classes (jb-*), and component styles.
 */

// Main components & bootstrap
export * from './lib/juicebar.component';
export * from './lib/bootstrap';

// UI Components (CDK-based)
export * from './lib/ui-components';

// Configuration
export * from './lib/config/base-app.config';
export * from './lib/config/app.config';

// Modules
export * from './lib/core/shared/shared-imports';
export * from './lib/core/shared/shared.module';
export * from './lib/core/modules/main/main.providers';
export * from './lib/core/modules/users/users.providers';
export * from './lib/core/modules/exports/exports.providers';
export * from './lib/core/modules/locations/locations.providers';
export * from './lib/core/modules/categories/categories.providers';
export * from './lib/core/modules/communications/communications.providers';
export * from './lib/core/modules/configurations/configurations.providers';
export * from './lib/core/modules/entities/entities.providers';
export * from './lib/core/modules/commerce/commerce.providers';
export * from './lib/core/modules/assets/assets.providers';
export * from './lib/core/modules/dashboard/dashboard.providers';
export * from './lib/core/modules/articles/articles.providers';
export * from './lib/core/modules/offers/offers.providers';
export * from './lib/core/modules/billboards/billboards.providers';
export * from './lib/core/modules/calendar/calendar.providers';
// The project's own modules (billboards, bookings …) read offers through it, as in the old juicebox
export * from './lib/core/modules/offers/offers.service';
export * from './lib/core/modules/offers/offers.types';
// The project's own modules (booking schedules …) use the calendar's service, its Exceptions and Schedule tabs and its
// booking dialog, as in the old juicebox
export * from './lib/core/modules/calendar/calendar.service';
export {WEEKDAYS} from './lib/core/modules/calendar/calendar.types';
// `CalendarTime` and `CalendarException` are already the offers' booking-calendar types; the calendar module's own carry
// a time's size and volume
export type {
  Booking, BookingCustomer, BookingDialogData, BookingFilterTerm, BookingPeriod, BookingListOptions, BookingsPage, BookingsQuery, Calendar,
  CalendarEnabledPeriod, CalendarException as CalendarScheduleException, CalendarPage, CalendarTime as CalendarScheduleTime,
  CalendarUpdate, Weekday,
} from './lib/core/modules/calendar/calendar.types';
export * from './lib/core/modules/calendar/details/exceptions/calendar-exceptions.component';
export * from './lib/core/modules/calendar/details/schedule/calendar-schedule.component';
export * from './lib/core/modules/calendar/details/view/booking-dialog.component';
// A project's own modules add their widgets to the dashboard, as in the old juicebox
export * from './lib/core/modules/dashboard/dashboard.service';
// The project's own modules (offers, billboards, marketing …) read and change articles through it, as in the old juicebox
export * from './lib/core/modules/articles/articles.service';
export * from './lib/core/modules/articles/articles.types';
// The article form, as the old ArticleModule exported it: the offers module's "Create article" dialog embeds it
export * from './lib/core/modules/articles/create/article-form.component';
// Carl Stahl's channels, languages and channel access
export * from './lib/core/shared/services/channel.service';
// A project's own modules call the customers service, as in the old juicebox, and add listing buttons with
// EntitiesService.addCustomActionButton
export * from './lib/core/modules/entities/entities.service';
export * from './lib/core/modules/entities/entities.types';

// Directives
export * from './lib/core/shared/directives/PromiseButton';
export * from './lib/core/shared/directives/HasPermissionDirective';
export * from './lib/core/shared/directives/HasPermissionHideDirective';
export * from './lib/core/shared/directives/no-permission-disable.directive';
export * from './lib/core/shared/directives/debounce/ng-select-debounce.directive';
export * from './lib/core/shared/directives/debounce/debounce-keyup.directive';

// Components
export * from './lib/core/shared/components/confirmation-dialog/confirmation-dialog.component';
export * from './lib/core/shared/components/listing/listing.component';
export * from './lib/core/shared/components/filter-container/filter-container.component';
export * from './lib/core/shared/components/page-size-selector/page-size-selector.component';
export * from './lib/core/shared/components/filter-bar/filter-bar.component';
// The split view: a project module's listing reads whether it is the compact list next to an open record
export * from './lib/core/shared/components/listing-pane/listing-pane';
// A record's files (the old juicebox app-media), for the modules that have media
export * from './lib/core/shared/components/media/media.component';
export * from './lib/core/shared/components/media/media.types';
// Opened by a project's own "Create vendor" listing button, as in the old company-profile module
export * from './lib/core/modules/users/listing/create-vendor/create-vendor.component';

// Services
export * from './lib/core/shared/services/configuration.service';
// Projects add their own users-listing buttons with UsersService.addCustomActionButton
export * from './lib/core/modules/users/users.service';
// For a project's own users tabs (componentOverrides): the module's texts and the editor of the groups themselves
export * from './lib/core/modules/users/i18n/user.translation';
export * from './lib/core/modules/users/listing/groups-modal/groups-modal.component';
// Other modules link locations (trainings, offers, events, …) with the old LocationsService
export * from './lib/core/modules/locations/locations.service';
export * from './lib/core/modules/locations/locations.types';
// Other modules pick categories with the old CategoriesService; a project replaces it with its own (e.g. Carl Stahl)
export * from './lib/core/modules/categories/categories.service';
export * from './lib/core/modules/categories/categories.types';

// Guards: projects put `canDeactivate: [unsavedChangesGuard]` on their own routes, as with the old UnsavedChangesGuard
export * from './lib/core/shared/guards/unsaved-changes.guard';

// The backend's password rules (BaseAppConfig.passwordPolicy), for a project's own password fields
export * from './lib/core/shared/password-policy/password-policy';
export * from './lib/core/shared/password-policy/password-policy.service';
export * from './lib/core/shared/password-policy/password-policy-message.pipe';

// Pipes
export * from './lib/core/shared/i18n/shared-translation.pipe';
export * from './lib/core/shared/pipes/time-ago.pipe';
export * from './lib/core/shared/pipes/proper-case.pipe';
export * from './lib/core/modules/main/i18n/main.translation';


// Types and interfaces
export * from './lib/core/shared/types/QueryOptions';
export * from './lib/core/shared/types/ComparedConfiguration';
export * from './lib/core/shared/types/Configuration';
export * from './lib/core/shared/types/Result';
export * from './lib/core/shared/types/ActionButton';
export * from './lib/core/shared/interfaces/ISort';
export * from './lib/core/shared/interfaces/ISearchTerm';
export * from './lib/core/shared/models/trainee.model';
export * from './lib/core/shared/models/searchprovider.interface';

// Additional services
export * from './lib/core/shared/services/socket.service';
export * from './lib/core/shared/services/NavigationService';
export * from './lib/core/shared/services/client-routes.service';
export * from './lib/core/shared/services/Juicebox.service';
export * from './lib/core/shared/services/sidebar.service';
export * from './lib/core/shared/services/brand.service';
export * from './lib/core/shared/services/helper.service';
export * from './lib/core/shared/services/email-domains.service';
export * from './lib/core/shared/services/CustomDatepickerI18n';
export * from './lib/core/shared/services/juice.service';

// Socket.io module and service
export * from './lib/core/shared/socket-io/socket-io.service';
export * from './lib/core/shared/socket-io/socket-io.providers';
export * from './lib/core/shared/socket-io/socket-io.module';
export * from './lib/core/shared/socket-io/config/socket-io.config';

// Additional pipes
export * from './lib/core/shared/pipes/TranslationPipe';
export * from './lib/core/shared/pipes/auto-language.pipe';

// Utilities and validators
export * from './lib/core/shared/util';
export * from './lib/core/shared/CustomValidators';

// Auto-language module and component
export * from './lib/core/shared/auto-language/auto-language.module';
export * from './lib/core/shared/auto-language/auto-language.component';

// Shared i18n dictionary
export * from './lib/core/shared/i18n/shared_dictionary';

// Table data type
export * from './lib/core/shared/components/listing/table-data';
