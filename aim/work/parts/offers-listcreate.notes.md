# offers — list and create (group `listcreate`)

## Files written
- `aim/juicebar/offers/list/juicebar.offers.list.aim` — the listing: page/size/pagination, columns, Location, sorting, Name/Location header search, type and category filters with "All", archived switch, open, "Add new", copy, delete ("Delete offer?"), seating export (`owners:excel:export`, `export.xlsx`). View OfferList; Operations CopyOffer, DeleteOffer, ExportSeating; Records OfferListFilters, OfferSort, OfferSearchTerm, SeatingExportFilters.
- `aim/juicebar/offers/create/juicebar.offers.create.aim` — the create page `/main/offers/offer-wizard`: every field, label, default, message, the dates' format, Public/Preview exclusivity, the coordinates look-up, what `createOffer` gets and stores, where it goes after, the unsaved question. View OfferCreatePage; Operation CreateOffer; Records OfferCreateData, OfferAddress, OfferCreateAttributes.

## Read
- Old admin master: `offers/listing/*`, `offers/wizard/*`, `offers/offers.service.ts`, `offers.route.module.ts`, `offers.module.ts`, `i18n/offers_dictionary.ts`, `date_and_time_pipe/date-only-pipe.ts`; `shared/listing/listing.component.ts`, `shared/auto-language`, `shared/page-size-selector`, `shared/filter-container`, `shared/confirmation-dialog`, `shared/DateCustomParser.ts`, `HasPermissionDirective`, `HasPermissionHideDirective`, `TranslationPipe`, `guards/unsaved-changes.guard.ts`, `excel-export/excel-export.service.ts`, `services/juice.service.ts` (request, getBlob), `Juicebox.service.ts` (slugify, getAutoLanguage, countries, Missing Permission listener), `helper.service.ts` (toDBDate), `leaflet.service.ts`, `categories.service` + base, `location/locations.service.ts`, `app.module.ts` (date formatter); node_modules ng-select 8.3 outputs, ngb-pagination `_setPageInRange`. Backend (juice-modules origin/master): OfferService (createOffer, fetchOffers, searchOffers, deleteOffer), models/Offer, shop HelperService (filter/sort queries), SlugService.uniqueSlugify, CategoryService.fetch + CategoryProvider + CategoryLanguageDecorator, LocationService.fetch, ExcelExportController, RemotableUserSessionFilter, Gateway (filter refusal = 400).

## Fixed on the owner's ruling (2026-12-01)
1. offer-listing.component.html:31 — the category select binds `(select)`, which ng-select does not emit: choosing a category never filters (LISTCATEGORY).
   Fix: choosing a category lists its offers; "All" or clearing lists all; reads the page it is on, like the type (LISTCATEGORY).
2. offer-listing.component.ts:143 + :238 — a per-language city is replaced by its text, then indexed by language again: nothing shows for a normal city, "Web" where the admin's language is missing (LISTLOCATION). amg-production fixes it.
   Fix: Location shows the city's text in the admin's language, a plain city as it stands, else "Web"; nothing in the offer is changed (LISTLOCATION).
3. offer-listing.component.ts:143 — `typeof null == 'object'`: an offer whose city is `null` throws and the page is not shown.
   Fix: a `null` city counts as no city and shows "Web"; the page shows (LISTLOCATION).
4. offer-listing.component.ts:205 — search results get `_location` instead of `location`; check_location (:237) throws for a found offer without a location, breaking the table.
   Fix: found offers show their location as read offers do; no failure without a location (LISTLOCATION).
5. offer-listing.component.ts:213 — reads `res.count`, which `searchOffers` does not return: no page numbers after a search (LISTTEXT).
   Fix: the pagination counts the offers found and shows page 1 (LISTTEXT).
6. offer-listing.component.html:64 — Type shows `row.type`; the label `typeName` (ts:146) is computed but never shown (LISTCOLS).
   Fix: Type shows the type's label (LISTCOLS); the filter's options show labels too, as the root's OFFTYPES now asks (LISTTYPE).
7. offer-listing.component.ts:75 — after a delete `ngOnInit()` resets the query: type, sort and archived dropped while the controls still show them (LISTDELETE).
   Fix: after a delete the listing is read with the type, category, sort and archived switch chosen (LISTDELETE).
8. offer-listing.component.html:46 / ts:56 — the archived switch reads page 1 without moving the pagination (LISTARCHIVED).
   Fix: switching "Show archived" reads page 1 and the pagination shows page 1 (LISTARCHIVED).
9. offer-listing.component.ts:228-231 — copy mutates the row and sends the display-normalised location; "undefined(1)" without a name in the admin's language; a row without `slug` throws after the name was changed (LISTCOPY).
   Fix: copy works on a copy of the row (row unchanged), sends the location as stored, "(1)" on the admin's-language name else the first language's, slug made also without one (LISTCOPY).
10. offer-wizard.component.html:170,194 — placeholder "yyyy-mm-dd", but the app's formatter (shared/DateCustomParser.ts:9-25, app.module.ts:101-104) reads and shows dd-mm-yyyy; a date typed as the placeholder says blocks Create silently (CRTDATES).
   Fix: placeholder kept; dates typed or shown as yyyy-mm-dd, a picked or typed date always taken (End before start included), non-dates count as no date; no silent block (CRTDATES, CRTVALID).
11. offer-wizard.component.ts:148-152 — the geocoding gets `offer.city`, a language map: the address reads "[object Object]" and the city check is always true (CRTCOORDS).
   Fix: the look-up gets the city's text in the admin's language and needs street, city and country (CRTCOORDS).
12. offer-wizard.component.ts:181 — the result is not checked; `Juice.request` resolves false on a 400 or no answer, so the listing opens though nothing was created (CRTDONE).
   Fix: the listing opens only once the offer is created; a refusal or no answer keeps the page, Create on again (CRTDONE).
13. offer-wizard.component.ts:185 — `markAsPristine()` runs before the answer: after a failed create, leaving asks nothing (CRTUNSAVED).
   Fix: the page counts as unchanged only once the offer is created (CRTUNSAVED).
14. offer-wizard.component.ts:162,177,180 — `isPrivate`, `owner_id` and top-level `password` are sent but never filled (CRTSEND).
   Fix: `isPrivate`, `owner_id` and top-level `password` are no longer sent (CRTSEND, OfferCreateData).
15. offer-wizard.component.html:205 — "To time" also bound to the `fromTime` control; no visible effect (values travel by ngModel).
   Fix: "To time" has its own value; nothing encoded shows the shared control (CRTDATES).
16. offer-wizard.component.html:28,78,94,106,118,134 — messages that can never show (no such validators): "include_description", "You must choose category.", "include_name" under the address fields.
   Fix: none of these messages is encoded; nothing shows that had no effect.

- Missing from the offers dictionary: `export_seating` (hover text shows "@export_seating").
- Hard-coded English: "Delete offer?", "Export offer seating?", "Web", the Name header placeholder "Name", `export.xlsx`; "yyyy-mm-dd", "Previewed offer can be accessed with a direct link. Example:", "/de-de/countrySlug/regionSlug/billboardSlug/offerSlug"; "Missing name translation" (auto-language); "Missing Permission" (global listener).
- From the shared dictionary: the unsaved question (`continue_without_saving_changes`, `are_you_sure_you_want_to_continue_withouth_saving_changes`, `cancel`, `ok`).

## Dependencies the lib will need
- Categories `juicecommerce:categories#fetch([], 0, 100, {filters: {}})`: the options must reach the backend so its language decorator turns names into text (lib `CategoriesService.fetch` types options as `{skipMiddleware?}` only).
- `JuiceboxService.getCountriesByLanguage`, `juice.getHttpUtil().getBlob` (seating export), `unsavedChangesGuard`, `PageSizeSelectorComponent`, the auto-language name display, the global "Missing Permission" handler. Locations `locations:service#fetch(0, 0, {filters: {type: 'region'}})`; `GeocodingService.coordinatesOf` (lib's swallows errors and returns null; the old look-up failure stopped the create).

## For the owner / main
- Root OFFTYPES now asks labels where types are offered: the listing's type filter options follow it (master listed them as stored; its second label template was evidently meant for the options).
- Root Record Offer lacks `assets` (the export button's condition); used in text only. Records added in my files: OfferListFilters, OfferSort, OfferSearchTerm, SeatingExportFilters; OfferCreateData, OfferAddress, OfferCreateAttributes.
- The listing deletes through `juicecommerce:offers#deleteOffer`, not the root's `DELETE /juicebox/offers/:id`.
- "Open an offer" navigates to the root's `View:OffersModule`; re-point to the details child's page view once settled. Dates: create now reads and shows yyyy-mm-dd (fix 10), in line with the details child's DETDATES.

## Branch differences
- amg-production: copy needs `offers:role#update|updated`; Location falls back to the plain city (`city[lang] || city`). cs-v12.0.x, fc-production, davinci-36.1.0: listing, wizard, service and export identical to master.
