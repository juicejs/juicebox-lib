# offers — group `core` (details, content, attributes, media, visitors)

## Files written
- `aim/juicebar/offers/details/juicebar.offers.details.aim` — offer page shell (tab labels, `amgshop`, View OfferPage) and the Details tab: fields, categories, AMG additional categories, address, regions, venues, dates, switches, preview link, password, save with geocoding, page reload and shown refusal, breadcrumb, unsaved question; Record Venue.
- `aim/juicebar/offers/content/juicebar.offers.content.aim` — Content tab: Description and Additional information editors, image upload to `/juicebox/offers/upload-image/<offerId>` with its toasts, the two saves and their 3-second notes, the unsaved question; Record EditorImageUpload.
- `aim/juicebar/offers/attributes/juicebar.offers.attributes.aim` — Attributes tab from `juicecommerce:offer:attribute`: three field groups, values, dropdowns, html editors uploading to the offer's route, save; Record OfferAttributeField.
- `aim/juicebar/offers/media/juicebar.offers.media.aim` — Media tab: shared media component under `offers`, reordering (saved via `updateOffer`), add/edit/remove notices.
- `aim/juicebar/offers/visitors/juicebar.offers.visitors.aim` — Visitors tab: `fetchOfferVisitors(0, 100, id)`, how the backend gathers rows, columns, client-side pages; Record OfferVisitor.
- Checker: `ok` for juicebar.offers (94 intents at the last run, after the 2026-12-01 fixes).

## Read
- Old admin (master): `offers/details/details.component.*`, `details/details/*`, `details/content/*`, `details/attributes/*`, `details/media/*`, `details/visitors/*`, `offers.route.module.ts`, `offers.service.ts`, `i18n/offers_dictionary.ts`, `i18n/offers.translation.ts`; `media/media.component.*`; `assets/components/asset-content/*`; `shared/listing/listing.component.ts`, `shared/angular-editor/ImageUploadService.ts`, `shared/tokens/angular-editor-config.token.ts`, `shared/confirmation-dialog/*`, `shared/i18n/shared_dictionary.ts`, `shared/DateCustomParser.ts`; `guards/unsaved-changes.guard.ts`, `HasPermissionDirective.ts`, `HasPermissionHideDirective.ts`, `TranslationPipe.ts`; `services/juice.service.ts`, `Juicebox.service.ts` (showToast, slugify, countries, getAutoLanguage), `helper.service.ts`, `leaflet.service.ts`; categories/locations/venues services; kolkov angular-editor 3.0.0-beta.0 (`onFileChanged`).
- Backend (juice-modules origin/master): `OfferService.ts` (getOffer, updateOffer, updateAttributes, addMedia/removeMedia/updateMedia, getArticles, fetchOfferVisitors, getArticleOwners, generatePreviewLink), `models/Offer.ts`, `CategoryService.fetch`, `CategoryProvider`, `CategoryLanguageDecorator`, `Entity.ts`.

## Fixed on the owner's ruling (2026-12-01)
Numbers as in `offers-bugs.md` 17–34 (same order); each `→` line is the corrected behaviour now encoded.
1. `details/details/details-offers.component.html:321` — `'offers:role#update' || 'offers:role#updated'` evaluates to `offers:role#update` only; `updated` is never checked (DETSAVE: off without `update`).
   → Save on with `offers:role#update` or `offers:role#updated` (DETSAVE).
2. `details/details/details-offers.component.ts:211-212` — `location !== null` lets `undefined` through, then reads `.street`: an offer stored without `location` cannot be saved, Save does nothing (DETSAVE).
   → no location stored is treated like `null`: no address fields, the rest saves (DETLOAD, DETSAVE).
3. `details/details/details-offers.component.html:21` with `.ts:136-183` — `getOffer` defaults slug and attributes but not `shortDescription`; for an offer without one the binding throws and the later fields are not filled (DETLOAD).
   → a missing short description starts empty, like slug and attributes (DETLOAD).
4. `details/details/details-offers.component.ts:177` — a city kept per language is cut to the admin's language and saved as one text, other languages lost (DETLOAD, Tests). May be meant; AMG branches keep it per language.
   → "City" edits the admin's language text of a per-language city, the other languages stay; geocoding uses that text (DETADDRESS, DETSAVE).
5. `details/details/details-offers.component.ts:252-255` — after Save the page reloads whatever the backend answered; a refusal is never shown (DETSAVE).
   → success reloads the page; a refusal or no answer shows the error (titled "@error", as Attributes), keeps the tab and its changes as not saved (DETSAVE).
6. `details/details/details-offers.component.html:296-304` — the preview example always uses `/de-de/` and the backend's address as host, while the link's slugs are in the admin's language (DETPREVIEW).
   → `/de-de/` path kept; the preview link is asked for in `de_DE` (fallback `en_GB`) (DETLOAD, DETPREVIEW).
7. `shared/tokens/angular-editor-config.token.ts` with `details/content/content-offers.component.ts:70-71` — the editor config is one shared root object; Content sets its `upload` on it, so the Attributes tab's html editors upload to whatever screen set it last and fail (TypeError) before any did (ATTRHTML).
   → html attribute editors upload to the offer's own `/juicebox/offers/upload-image/<offerId>`, as Content (ATTRHTML).
8. `offers.route.module.ts` — Content, Media and Visitors have the unsaved-changes guard but no form it can see (`advanceForm` in Content is never bound), so they never ask (CONTLEAVE, MEDIALEAVE, VISLEAVE).
   → Content asks before leaving with an editor text changed and not saved, satisfies OFFUNSAVED; Media and Visitors never ask, as the root now says (CONTLEAVE, MEDIALEAVE, VISLEAVE).
9. `details/content/content-offers.component.ts:128-130` — "Additional information" Save sends the whole attributes as read when the tab opened; `updateOffer` sets them whole, overwriting later attribute changes and storing attribute dates as texts (CONTSAVE).
   → "Additional information" sends only `additional_info` through `updateAttributes`; other attributes stay (CONTSAVE).
10. `details/attributes/attributes-offer.component.ts:98` — `attr.name[0]` on a per-language name gives undefined; the label shows only ":" (ATTRFIELDS).
   → a per-language name without the admin's language shows its first language's text (ATTRFIELDS).
11. `details/attributes/attributes-offer.component.ts:82-85` — breadcrumb "Offers" (not "Offer") links to `/main/article` (ATTRCRUMB).
   → breadcrumb "Offer" linking to `/main/offers` (ATTRCRUMB).
12. `details/attributes/attributes-offer.component.ts:128` — `Object.keys(offer.attributes)` throws for an offer without attributes; the form is not set up (ATTRLOAD).
   → an offer without attributes shows the fields empty (ATTRLOAD).
13. `details/attributes/attributes-offer.component.html:39` with `.ts:137-139,161-162` — every dropdown field binds the one `category` property; only a field with property `category` loads its value, all save the same choice (ATTRDROPDOWN).
   → each dropdown holds and saves its own value under its `property` (ATTRDROPDOWN).
14. `details/visitors/visitor-offers.component.ts:38-41` — `changePage` returns `[]` and the backend ignores page/pageSize; page buttons do nothing (VISPAGES).
   → rows paged on the client, ten to a page; a page button shows its rows (VISPAGES).
15. `details/visitors/visitor-offers.component.html:19-23` — "Asset" shows the visitor's `title` (academic title) through the dictionary (VISCOLS).
   → "Asset" shows nothing (VISCOLS).
16. `details/visitors/visitor-offers.component.html:31-35` — "Details" reads `row.asset`, which visitors lack; always empty (VISCOLS).
   → "Details" shows nothing (VISCOLS).
17. `details/visitors/visitor-offers.component.html:40-49` with `.ts:63-83` — `deactivate` and `edit` are commented out; the buttons do nothing (VISACTIONS).
   → no buttons under "Actions" (VISACTIONS).
18. `details/visitors/visitor-offers.component.ts:89-93` — when the visitors cannot be read the spinner stays for good (VISLOAD).
   → the spinner stops on a failed read; the list stays empty (VISLOAD).
- Dead, not encoded: validation messages never triggered (`details-offers.component.html:23-25, 72-75, 114-156`: "You must include description", "You must choose category.", "You must include a name" under the address); `Validators.required` on every attribute field, never checked; `imageUploadResponse` and `filebrowserImageUploadUrl`/`fileTools_requestHeaders` CKEditor leftovers in Content.

## Labels
- Missing from the offers dictionary (show "@key"): `additional_information_saved`, `attributes_updated`, `error`.
- Hard-coded English: "Image uploaded" (ImageUploadService), "Image was added", "Media was updated", placeholders "yyyy-mm-dd" (Details) and "dd-mm-yyyy" (Attributes), the preview example "…/de-de/countrySlug/regionSlug/billboardSlug/offerSlug", editor placeholder "Enter text here...".
- Dictionary `save` is " Save" (leading space); Details uses `update` ("Save"). Tab label `attributes` is "Attribute". Attribute field labels are config `name`s, not translated.
- CONTEDIT follows the approved articles DESCEDIT (lib editor strips script-running HTML); the old config had `sanitize: false`.

## Root and other modules
- DETOPEN follows the root's new OFFTABS: tabs "AMG Contents", "Vehicles", "Suggested Events" (dictionary `amg-contents`, `vehicles`, `suggested_events`) after "Articles".
- Content's two Saves still check `offers:role#update` only, as on master (the ruling named Details' Save).
- Root Record Offer lacks `additional_categories` and `isPrivate`; I named them only in the UpdateOfferDetails input. Attribute keys used here: `location`, `venues`, `password`, `coordinates`, `previewLink`, `additional_info`.
- The Details tab does not call `addCategory` on master (only articles' `ArticleService.addCategory` is used elsewhere).
- Uses `aim:juicebar.locations#Capability:Geocoding` (same Esri `find` endpoint as leaflet-geosearch's EsriProvider; offers pass the country code, not its name).

## Dependencies the lib will need
- Old `venues` backend service (`venues#fetch`): no lib module; Record Venue defined in details.
- `locations:service#fetch` (type `region`), `juicecommerce:categories#fetch`, `GeocodingService`, `JuiceboxService.getCountriesByLanguage`, shared media component (`enableSort`), RichTextEditorComponent with `config.upload` and `allowImages`, `unsavedChangesGuard`, configuration `getByKey`/`getBySchema`.
- No `asset-content` needed: Visitors' "Asset" and "Details" now show nothing.

## Branch differences (master is the reference)
- amg-production/amg-staging/AIO-666/codex: Saves check `update|updated`; with `amgshop` the city is edited and kept per language; `amgshop` read before the offer.
- avra-1/avra-staging: tab bar is a labelled nav (`offer_navigation`); short description set into the form after load (avoids bug 3).
- aitac-*/cse-*/PLN-15/davinci-14…16 and similar: older versions — no AMG additional categories, city per language, Save checks `offers:role#updated`, CKEditor in Attributes/Content.
