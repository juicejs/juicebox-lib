# Notes: offers, AMG pages (group `amg`, 2026-12-01; owner's ruling applied the same day)

## Files written

- `aim/juicebar/offers/amgdashboard/juicebar.offers.amgdashboard.aim` — AMG dashboard tab: gauges, non-event articles table, state buttons, project ID / event code choices (combined), Update, paged bookings with expandable guests/services, open booking; Records `DashboardReport`, `DashboardBooking`, `DashboardGuest`, `BookingService`, `AdditionalArticle`; Operations `LoadDashboardReport`, `FilterDashboard` (root `AmgDashboardReports`).
- `aim/juicebar/offers/amgdeals/juicebar.offers.amgdeals.aim` — `offer-amg` (address only): Zoho report gauges, product bar chart, state buttons + project ID filter (combined), paged deals with contacts/products, Deal details dialog (row click), Open Zoho; Records `ZohoEventReport`, `ZohoDeal`, `DealContact`, `DealProduct`; View `DealDetailsDialog`; Operations `LoadDeals`, `FilterDeals`.
- `aim/juicebar/offers/amgcontents/juicebar.offers.amgcontents.aim` — "AMG Contents" tab (`amgshop`): five forms (top/bottom/additional top/additional bottom/banner), download upload, Save; Records `AmgContent`, `AmgBanner`; Operations `UploadAmgDownload` (`juicebar#Capability:MediaStorage`), `SaveAmgContent`.
- `aim/juicebar/offers/vehicles/juicebar.offers.vehicles.aim` — "Vehicles" tab (`amgshop`): title/headline/subline + two drag lists of vehicle articles; Record `VehiclesContent`; Operation `SaveVehicles`.
- `aim/juicebar/offers/suggestedevents/juicebar.offers.suggestedevents.aim` — "Suggested Events" tab (`amgshop`): two drag lists of public offers; Operation `SaveSuggestedEvents`.

Checker: `ok (94 intents)` after the ruling. Defined here, not in the root: Capability `ZohoEventReports` (`service:zoho#getEventReport`, in amgdeals); the Records above. `AmgContent`, `AmgBanner` and `VehiclesContent` bind to `offers.types.ts`, which does not exist yet.

## Read

- Old juicebox master: `offers/details/{amg-dashboard,amg,amg/deal-details,amg-contents,vehicles,suggested-events}/*`, `details.component.*`, `offers.route.module.ts`, `offers.module.ts`, `offers.service.ts`, `i18n/offers_dictionary.ts`, `offers.translation.ts`; `TranslationPipe.ts`, `HasPermissionDirective.ts`, `HasPermissionHideDirective.ts`, `services/Juicebox.service.ts` (`hasPermission`, `showToast`), `pipes/auto-language.pipe.ts`, `shared/listing/listing.component.ts`, `shared/gauge-widget/gauge.component.ts`, `shared/angular-editor/ImageUploadService.ts`, `shared/tokens/angular-editor-config.token.ts`, `article/article.service.ts`.
- Backend: juice-modules `OfferService` (`getOffer`, `fetchOffers`, `updateOffer`), `ArticleService` (`fetch`, `fetchById`), `MediaService#store`. GitHub (read-only): `juicejs/amg-experience-frontend` `amg-experience/src/modules/bookings/services/DashboardService.ts`, `amg-experience/src/services/ZohoService.ts`, `juicebox/src/app/offers/details/details.component.{html,ts}`; `juicejs/amg-experience` `DashboardService.ts`.

## Not as the task assumed, and the ruling

- `amg-contents` has no text editor (one-line inputs); it only set the root-wide editor upload URL. Ruled: dropped.
- `amg/deal-details` was never opened (`openDetails`, amg-offers.component.ts:156, expected `(select)`'s `deal.selected[0]`). Ruled: a row click opens it (DEALDIALOG); arrow only expands, Zoho button only opens Zoho.
- AMG's own admin (`amg-experience-frontend` `juicebox/src/app/offers/details/details.component.html`) links AMG Contents, Vehicles, Suggested Events as tabs (+ Taxation). Ruled: tabs with `amgshop`; Taxation out; `offer-amg` address only.
- New, fixed under the owner's "fix them all" (2026-12-01): amg-offers.component.html:226 — deals' "Details" shows `row.name`, but Zoho deals carry no `name` (ZohoService builds `id`, `event_name` …), so the cell is empty, as #72. Encoded as old.

## Fixed on the owner's ruling (2026-12-01) — numbers as in `offers-bugs.md`

70. amg-dashboard.component.html:270,289 — "Source" column twice; encoded twice. Fix: one "Source" column (AMGDLIST).
71. amg-dashboard.component.html:172-177 — guest with neither role nor internal flag gets no Role cell; later values shift left. Fix: an empty Role cell (AMGDDETAIL).
72. amg-dashboard.component.html:250 — "Details" shows `row.name`; AMG's dashboard bookings carry `number`, no `name`, so the cell is empty. Fix: the cell shows the booking's number (AMGDLIST).
73. amg-dashboard.component.html:285 — customer without names shows "undefined undefined". Fix: first and last names it has, nothing without (AMGDLIST).
74. amg-dashboard.component.ts:103-108,127-134 — "All" with project ID and event code returns in the project branch: filtered by project only; project/event choices also ignore the other choice and the state (ts:144-202). Fix: state, project ID and event code always combine via one `filterStates` call; waiting list per project/event (AMGDFILTER, `FilterDashboard`).
75. amg-dashboard.component.html:105,124 — "Update" is a radio of the state group with value `all`: after another state was chosen it also runs filterStates("all") (a second, cached load) alongside the update. Fix: "Update" is a plain button: chooses "All", clears both choices, one read with `update` (AMGDUPDATE).
76. amg-dashboard.component.html:333 / amg-offers.component.html:311 — pager never gets a count (`length` 0, `changePage` returns []): an empty pager; all rows on one page. Fix: 10 rows a page on the client, up to 10 page numbers, ellipses, no first/last (AMGDLIST, DEALLIST).
77. amg-offers.component.ts:164 — `filterList` is empty: the state buttons filter nothing. Fix: each button lists the deals of the states its count uses, with the project ID (DEALBUTTONS); "Update" chooses "All", clears the project, runs no filter (DEALUPDATE).
78. amg-offers.component.html:167 — second contacts block iterates `deal.contacts` (row toggled last), not `row.contacts`. Fix: each details shows its own row's contacts (DEALDETAIL).
79. amg-offers.component.ts:183-192 vs 300-311 — booked state names differ ("Gebucht |  Mit Anzahlung" two spaces vs one), so the project filter and the full report count different states. Fix: one set, the total-sales list with the "|" names spelled with two spaces as the icons/dictionary have them (DEALBOOKED).
80. amg-offers.component.ts:223,268,325 — `stocks[0].total` throws for an event article without stocks; the spinner stays. Fix: an event article without stocks counts 0 (DEALGAUGES).
81. amg-contents.component.ts:335 — `addtional_bottom_content` typo: the Additional Bottom download is uploaded but never set. Fix: the Additional Bottom download is set like the others (AMGCDOWNLOAD).
82. amg-contents.component.ts:127-128 — offer without `attributes`: assignment into undefined, the forms fail. Fix: an offer without attributes shows all five forms empty (AMGCLOAD).
83. amg-contents.component.ts:183-185 — no result check: "… Saved" shows whatever the backend answers. Fix: "… Saved" only on a success answer, nothing otherwise (AMGCSAVE).
84. vehicles.component.ts:114-124, suggested-events.component.ts:90-100 — success toast shown at once regardless; on failure both toasts. Fix: one toast after the answer: success or "… not saved!" (VEHSAVE, SUGGSAVE).
85. vehicles.component.ts:61,55,111 — only the first 10 vehicles (ListingComponent page size) are read; chosen ones beyond are never shown and dropped on save; chosen order shown as read, not as stored. Same with 100 offers in suggested-events.component.ts:43,66,88. Fix: all vehicles / all non-archived offers read; chosen shown in stored order (VEHLIST, SUGGLIST).

## Labels

- Dictionary lacks: `no_data_to_display` (shows "@no_data_to_display"), `cancelled` (dashboard state hover "@cancelled"); deal states "Vollständige Online Buchungen", "Gebucht - Ohne Anzahlung", "Qualifikation" (hover "@…"); Deal details columns `role`, `mobile`, `birthdate` ("@role" …). `save` is " Save" (leading space).
- Hard-coded: dashboard "All", "Booked", "Option", "Canceled", "Select Project ID", "Select Event Code", detail headers ("Name", "Role", "Email", "Mobile", "Address", "Birthdate", "Language", "Sanktionsprüfung OK", "Sanktionsprüfungsdatum", "State", "Places", "Price"), "OK"/"Unverified", " €", "All data loaded!", "Error while fetching the bookings!"; deals "All", "Paid", "Booked", "Reserved", "New", "Storno", "Select Project ID", "Loading", same detail headers, Deal details "Guests", "Options"; contents headings "Top Content", "Bottom Content", "Additional Top Content", "Additional Bottom Content", "Banner Content"; "Vehicles Content: (every offer page)", "Vehicles saved successfully!", "Vehicles not saved!", "Suggested Events saved successfully!", "Suggested Events not saved!".

## Dependencies the lib will need

- A dialog for Deal details (old NgbModal `lg`). A gauge (old `shared/gauge-widget` `app-gauge`, canvas arc, de-DE/compact figures) and a horizontal bar chart (old `ng-apexcharts`): the lib has neither.
- Expandable table rows (old ngx-datatable row detail) for bookings and deals.
- Two drag lists with select/deselect all (old dragula): the lib's `exports/export-template-editor` has a CDK version to reuse.
- `ui-components/file-input`; `ArticlesService.get`/`fetch` (exist); `media#store` (`juicebar#Capability:MediaStorage`); the bookings module's `/main/bookings/details/:id/customer` (not in the lib).

## Branch differences

- amg-production: Save on contents/vehicles/suggested checks `offers:role#update|updated`; dashboard filters reworked into one `applyDashboardFilters` (state + project + event code together), event code an ng-select, "All" from `all_places`, "Places"/"Guests" labelled `quantity`.
  Fix: the cell shows the deal's customer's name, as the Deal details dialog's title does (DEALLIST).
