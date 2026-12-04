# billboards — pages (group `pages`)

## Files written
- `aim/juicebar/billboards/list/juicebar.billboards.list.aim` — listing: page sizes 10/20/30/50, pagination, Title + Actions columns, sort (no language sent; Actions sortable), row click, "Add new", delete ("Delete billboard?"). View BillboardList; Operation DeleteBillboard; Records BillboardListOptions, BillboardSort.
- `aim/juicebar/billboards/create/juicebar.billboards.create.aim` — create page: Title, message, what `createBillboard` gets (slug, `entity_id` with fallback id, Home header part), what the backend stores, listing after any answer, unsaved question. View BillboardCreatePage; Operation CreateBillboard; Records BillboardCreateData, BillboardCreateAttributes.
- `aim/juicebar/billboards/details/juicebar.billboards.details.aim` — opened billboard (tabs, no header) and Details tab: every field, categories, regions, countries, switches, preview link, password, Save (slug, geocoding, `attributes.*` paths), breadcrumb, unsaved rules. Views BillboardPage, DetailsTab; Operation UpdateBillboardDetails; Record BillboardContact.
- `aim/juicebar/billboards/header/juicebar.billboards.header.aim` — Header page at `header-billboards` only: five parts, labels, checkboxes, types, categories, Save off without a type, never asks. View HeaderPage; Operation SaveBillboardHeader; Record HeaderComponent.
- `aim/juicebar/billboards/media/juicebar.billboards.media.aim` — Media tab: shared media component, collection `billboards`, add/edit/remove and their notices. View MediaTab; Operations AddBillboardMedia, UpdateBillboardMedia, RemoveBillboardMedia.

## Read
- Old admin master: `billboards/**` (listing, wizard, details shell, details-billboard, header-billboard, media-billboards, service, route module, module, model, dictionary, translation pipe); `shared/listing/listing.component.ts`, `shared/auto-language`, `shared/page-size-selector`, `shared/confirmation-dialog`, `shared/i18n/shared_dictionary.ts`, `media/media.component.*`, `media/add-media`, `HasPermissionHideDirective`, `TranslationPipe`, `guards/unsaved-changes.guard.ts`, `services/juice.service.ts` (request: 400/0 resolve false), `Juicebox.service.ts` (slugify, getAutoLanguage, countries, Missing Permission listener), `leaflet.service.ts`, `categories` base service, `location/locations.service.ts`, `company.model.ts`; node_modules ngx-datatable 20.1 (column defaults: sortable, prop from name), ng-select 8.3, angular2-promise-buttons.
- Backend (juice-modules origin/master): BillboardService (fetch, fetchOne, createBillboard, updateBillboard, deleteBillboard, addMedia, removeMedia, updateMedia, onStartup media collection), BillboardProvider, Billboard model (generatePreviewLink), types, Managed.update ($set), HelperService (sort queries, saveDeletedDocumentSlug), SlugService, CategoryService/Provider/LanguageDecorator, LocationService.fetch.

## Old-frontend bugs (encoded as master has them)
1. listing/billboards-listing.component.ts:61,83 — `options` never gets `language`: sorting Title orders by the first project language with a text, not the admin's (BBLISTSORT).
2. listing/billboards-listing.component.html:42 — the Actions column has no `prop`/`[sortable]="false"`: its header sorts by `actions`/`aktionen`, ordering nothing (BBLISTSORT).
3. listing/billboards-listing.component.ts:70 — after a delete `ngOnInit()` resets `options`: the sort is dropped while the header still shows its arrow (BBLISTDELETE).
4. billboard-wizard.component.ts:42,63 — `billboard.title` starts undefined; `slugify(undefined)` throws: "Create" before typing does nothing, silently (BBCRTSEND).
5. billboard-wizard.component.ts:61-75 — the required validator never stops sending: an emptied title creates a billboard with an empty title (BBCRTTITLE, BBCRTSEND).
6. billboard-wizard.component.ts:46-49 — a user without organisation gets the hard-coded `5bcedfd587cfe0115c5df959` written into the signed-in user object (`getUser()`); the backend ignores `entity_id` anyway (BBCRTSEND).
7. billboard-wizard.component.ts:66-74 — the answer is not checked: after a refusal the page is marked unchanged and the listing opens (BBCRTDONE, BBCRTUNSAVED).
8. details-billboard.component.ts:62 + .html:65 — the preview link is built in the admin's language but shown after "/de-de/": an en_GB admin gets English slugs under the German path (BBDETPREVIEW).
9. details-billboard.component.ts:208 — `setButtons()` calls `markAsPristine()`: switching Public or Preview wipes earlier unsaved changes from the question (BBDETUNSAVED).
10. details-billboard.component.ts:173 — `markAsPristine()` right after sending, before the answer: after a refused save leaving asks nothing (BBDETUNSAVED).
11. details-billboard.component.ts:133-172 — Save ignores validity: empty title, bad e-mail (.html:125 pattern) and no region (`location` required, :121) are sent; the marks have no message (BBDETSAVE, BBDETCONTACT).
12. details-billboard.component.ts:179 — `{filters: {parents: true}}`: the shop backend's categories fetch reads no `filters`, so child categories are offered too (BBDETCATS); the Header page filters parents on the client instead.
13. details-billboard.component.ts:147-171 — the answer is not checked and nothing is shown or read again (BBDETSAVE).
14. header-billboard.component.ts:122-124 — `headerForm` is bound to no field, so the route's UnsavedChangesGuard never asks on Header (BBHDRLEAVE) — against the root's BBUNSAVED.
15. header-billboard.component.ts:152-158 — no try/finally: a failed call (other than 400/no answer) leaves "Save" spinning and off (BBHDRSAVE).
16. media-billboards.component.ts:53-54 — "Image was added" shows whatever `addMedia` answered (BBMEDADD); :60-62 removal re-reads without checking (BBMEDREMOVE).

## Labels
- The dictionary has every key these screens use; `save` is " Save" (leading space).
- Hard-coded English: "Delete billboard?", "You must include a title." (details; the wizard uses `must_include_title`), "Header Component", the type options "Articles"/"Offers"/"Categories" and the default part labels, "Image was added", "Media was updated", "Billboards" (Media breadcrumb), "/de-de/countrySlug/regionSlug/billboardSlug", "Missing name translation" (auto-language), "No data to display" (datatable), "Missing Permission" (global listener).
- From the shared dictionary: the unsaved question (`are_you_sure_you_want_to_continue_withouth_saving_changes`, `cancel`, `ok`); media labels from the media dictionary.

## Dependencies the lib will need
- `juicecommerce:billboards` calls: `fetch`, `fetchOne(id, {generatePreviewUrl, language})`, `createBillboard`, `updateBillboard`, `deleteBillboard`, `addMedia`, `removeMedia`, `updateMedia`. The listing, create and delete do not use the root's BillboardRoutes `Fetch`/`Create`/`Delete` REST routes.
- Categories `juicecommerce:categories#fetch([], 0, 100, {filters: {parents: true}})` (Details) and `{filters: {}}` (Header): options must reach the backend so its language decorator turns names into text (lib `CategoriesService.fetch` types options as `{skipMiddleware?}`).
- Locations `locations:service#fetch(0, 0, {filters: {type: 'region'}})`; `getCountriesByLanguage`; `getAutoLanguage`; `GeocodingService.coordinatesOf` (lib returns null on failure; old Details kept the coordinates as read on failure, null only for no match); shared `MediaComponent` (no `enableSort`, no `enableCopyUrl`); `unsavedChangesGuard`; `PageSizeSelectorComponent`; the permission-hiding of tabs; the global "Missing Permission" handler.

## For the owner / main
- Root BBUNSAVED lists Header among pages that ask; master never asks (bug 14). `header` encodes "never asks" without a `from` trailer.
- The opened billboard page has no header with the billboard's name (offers got one by ruling; not added here).
- Backend: `updateMedia` answers `offer_not_found` for a missing billboard; `filters.parents` is ignored by the shop categories fetch.

## Branch differences
- fc-production, davinci-36.1.0: Details switches bound through the form only (patched after load, `valueChanges` → setButtons); the Categories select lost its ngModel, so the billboard's categories are not shown and the read ones are sent back unchanged.
- amg-production: media also accepts `.mp4`. cs-v12.0.x: identical to master for these screens.
