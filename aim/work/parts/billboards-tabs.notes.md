# billboards — group `tabs` (Content, Opening times, Articles, Offers)

## Files written
- `aim/juicebar/billboards/content/juicebar.billboards.content.aim` — Content tab: five sub-tabs (Opening Times first, only the open one kept), per-sub-tab read, four rich text editors of `attributes.<field>`, Save (0.3 s, no notice, no permission check), editor image upload, breadcrumb, never asks; Record EditorImageUpload.
- `aim/juicebar/billboards/openingtimes/juicebar.billboards.openingtimes.aim` — opening times on the sub-tab and at `opening-times-billboards`: days, add/edit dialog, backend overlap rule, remove, `additionalTimesText` (400 chars), upload, "@profile"/"@schedule"; Record OpeningTime.
- `aim/juicebar/billboards/articles/juicebar.billboards.articles.aim` — Articles tab: list (answer order), remove via `juicecommerce:billboards#deleteArticle`, "Add article" dialog as master has it (broken, see bugs), unused route call `deleteArticle` (BBARTCALL).
- `aim/juicebar/billboards/events/juicebar.billboards.events.aim` — Offers tab: list in billboard order, struck through unless public and not ended, move up/down, remove via `#deleteOffer`, "Add Offer" dialog (`searchOffers` 10, `addtoBillboard`), unused route call `deleteEvent` (BBEVTCALL).

## Read
- Old (master): `billboards/details/{content-billboard/**,articles-billboard,events-billboard,add-article,add-offer,details-billboards.component.html}`, `billboards.{module,route.module,service}.ts`, `i18n/*`; `guards/unsaved-changes.guard.ts`, `shared/tokens/angular-editor-config.token.ts`, `shared/angular-editor/{ImageUploadService.ts,angular-editor-toolbar.component.ts}`, `shared/auto-language/*`, `shared/listing/listing.component.ts`, `TranslationPipe.ts`, `ManagedCollectionObservable.ts`, `article/article.service.ts` (get, search), `services/juice.service.ts#request`, `main/main.component.*` (breadcrumb); ng-select 8 outputs (`node_modules`).
- Backend (juice-modules origin/master): `BillboardService.ts` (fetchOne, updateBillboard, manageOpeningTimes, addtoBillboard, deleteArticle, deleteOffer), `models/Billboard.ts`, `types/UpdateBillboardData.ts`, `OfferService.ts` (getOffer returns the offer unwrapped, searchOffers), `ArticleService.ts#fetchById`, `HelperService.getLocalisedFilterQuery`.
- Lib: `offers.service.ts` (get, searchOffers), `articles.service.ts` (get, search), ui-components (rich-text-editor, timepicker, tabs, select, data-table), `core/shared/guards/unsaved-changes.guard.ts`.

## Old-frontend bugs (old behaviour encoded; requirement in brackets)
1. `billboards.route.module.ts:40` + `guards/unsaved-changes.guard.ts:31-38` — the guard looks only at ContentBillboardComponent's own FormGroups; the editors (ngModel in ContentTabsComponent) and the opening-times FormGroup sit in children, so Content never asks (BBCONTLEAVE). Root BBUNSAVED says Content asks: conflict for the owner to rule; root text needs adjusting either way.
2. `content-tabs.component.ts:62` — billboard not read: TypeError on `title`, no breadcrumb; a Save then sends without an id (BBCONTLOAD).
3. `content-tabs.component.ts:47` — writes `upload` into the root-wide ANGULAR_EDITOR_CONFIG; it stays for later editors on other screens (cf. offers-articles notes #53) (BBCONTUPLOAD).
4. `opening-times.component.ts:139` — sets `filebrowserImageUploadUrl` (a CKEditor key angular-editor ignores): at `opening-times-billboards` the text's image goes wherever the last editor screen pointed the shared config, or nowhere (BBTIMEUPLOAD).
5. `opening-times.component.html:58` — `(fileUploadResponse)` on the Save button never fires; `imageUploadResponse` is dead code (not encoded).
6. `opening-times.component.ts:133-137` — breadcrumb labels `profile`/`schedule` not in the dictionary: "@profile"/"@schedule", empty link (BBTIMECRUMB).
7. `add-opening-time.component.html:2` — label `edit` missing: "@edit Time - Monday" (BBTIMEDIALOG).
8. `add-opening-time.component.ts:75,81` — browser `alert("Invalid times")`, English only; the dialog closes anyway (BBTIMESAVE).
9. `opening-times.component.ts:185` — `result.then` without catch: Escape/click outside rejects unhandled, nothing re-read (BBTIMESAVE).
10. `articles-billboard.component.ts:56-61` — reads not awaited: list in answer order; `if (art)` is true for a refused answer, so an undefined `payload` is listed (BBARTLOAD).
11. `articles-billboard.component.ts:64-68`, `events-billboard.component.ts:54-58` — breadcrumb "Billboards" hard-coded, link `/main/billboard` (not an address) (BBARTCRUMB, BBEVTCRUMB).
12. `add-article.component.ts:42-47,59-61` — `this.billboard` is the whole answer `{success, payload}`: `_id` undefined, so `addtoBillboard` goes without a billboard id; held articles never found, so none is off (BBARTADD, BBARTADDSEND).
13. `add-article.component.ts:85` — sends `{article: ids}`; backend `addtoBillboard` reads `articles`: nothing would be added even with an id (BBARTADDSEND).
14. `add-article.component.html:12` — `(keyup)="typed($event)"` sends the KeyboardEvent as the search term (BBARTADD).
15. `add-article.component.ts:59-61` — each key re-reads the billboard into the object holding ngModel `article_id`: the choice is cleared (BBARTADD).
16. `add-article.component.ts:83` + `articles-billboard.component.ts:96-104` — chosen ids pushed as one array entry; the tab empties its list and calls `fetchById` with the array, so the billboard's articles vanish from the list (BBARTADDSEND).
17. `add-article.component.html:18-24` — two templates both `ng-label-tmp ng-option-tmp`; the first wins, so chosen articles have no × of their own (BBARTADD).
18. `add-offer.component.html:13` — `(select)` is not an ng-select 8 output (it is the DOM text-selection event): chosen offers stay offered until the next key (BBEVTADD).
19. `add-offer.component.html:24` — chosen label `item.name[lang]` without fallback: empty for an offer without that language (BBEVTADD).
20. `events-billboard.component.ts:130-165` — `splice(from-1)`: up on the first puts it before the last; down on the last stays; both still saved (BBEVTMOVE).
21. `events-billboard.component.ts:51-57` — billboard not read: the placeholder `{offers:[{offers:""}]}` goes to `getOffer`, then TypeError on `title` (BBEVTLOAD: no breadcrumb).

## For the root (main agent)
- BBUNSAVED: see bug 1. Opening times, Articles and Offers match it (never ask).
- BillboardRoutes `DeleteArticle`/`DeleteEvent`: no screen calls them; the tabs use the gateway `juicecommerce:billboards#deleteArticle` / `#deleteOffer`. Kept as service calls (BBARTCALL, BBEVTCALL), as offers did with ARTCALLS.
- Root Record Constraints list `openingTimes` among texts per language: on master no screen edits such a text; `attributes.openingTimes` is the weekday map, and the backend drops `en_GB`/`de_DE` texts on the first change (BBTIMERULES).

## Labels
- Missing from the dictionary (shown "@key"): `profile`, `schedule`, `edit`.
- Hard-coded English: "Billboards" (Articles/Offers breadcrumb), "Index", "Too many characters", "Invalid times" (browser alert), "Image uploaded", "Enter text here...", "Missing name translation".
- Oddities: `save` en_GB " Save" (quoted "Save"); the Offers dialog uses `add_offer` "Add Offer" (not `add_event` "Add offer"); placeholder `event` "Offer".

## Dependencies the lib will need
- BillboardsService: `get`, `updateBillboard`, `manageOpeningTimes`, `addtoBillboard`, `deleteArticle`/`deleteEvent` (routes); gateway `#deleteArticle`, `#deleteOffer`; type `BillboardOpeningTime` in `billboards.types.ts`.
- Lib has: OffersService `get`/`searchOffers`, ArticlesService `get`/`search`, RichTextEditorComponent, TimepickerComponent, TabsComponent, SelectComponent (multiple), DataTableComponent; an auto-language display ("[EN] name") is needed for the dialogs' options.
- Article search route `POST /juicebox/articles/search/:page/:pageSize` (articles ArticleRoutes.Search).

## Branch differences
- fc-production, fc-berlin-fix, davinci-32.2–36.1: "Add Offer" searches 200 offers, not 10; plus the layout change below.
- davinci-27–31, 28.1.0-education, temporary: "Save" beside the editors (Content and additional opening times text), layout only.
- aitac-17.0.0 (older): no "Opening Times" sub-tab, own CKEditor config; Offers names not struck through, list rebuilt unordered after Add.
- origin/PLN-15 (2023): a "presentation" sub-tab first; ngx-select-ex in the dialogs.
