# Offers: bugs in the old admin's frontend (2026-12-01)

Found while encoding `juicebar.offers` from the old juicebox (master), and each checked by me in the old code (all real; three corrected below). Each is encoded in the intent as the old admin behaves; the owner rules which the lib fixes. Backend calls the old admin makes that I couldn't find locally are not listed: they belong to other backends.

## Listing and create (16)

1. offer-listing.component.html:31 — the category select binds `(select)`, which ng-select does not emit: choosing a category never filters (LISTCATEGORY).
2. offer-listing.component.ts:143 + :238 — a per-language city is replaced by its text, then indexed by language again: nothing shows for a normal city, "Web" where the admin's language is missing (LISTLOCATION). amg-production fixes it.
3. offer-listing.component.ts:143 — `typeof null == 'object'`: an offer whose city is `null` throws and the page is not shown. (Verified: the listing stays empty, the rest of the page shows.)
4. offer-listing.component.ts:205 — search results get `_location` instead of `location`; check_location (:237) throws for a found offer without a location, breaking the table.
5. offer-listing.component.ts:213 — reads `res.count`, which `searchOffers` does not return: no page numbers after a search (LISTTEXT).
6. offer-listing.component.html:64 — Type shows `row.type`; the label `typeName` (ts:146) is computed but never shown (LISTCOLS).
7. offer-listing.component.ts:75 — after a delete `ngOnInit()` resets the query: type, sort and archived dropped while the controls still show them (LISTDELETE).
8. offer-listing.component.html:46 / ts:56 — the archived switch reads page 1 without moving the pagination (LISTARCHIVED).
9. offer-listing.component.ts:228-231 — copy mutates the row and sends the display-normalised location; "undefined(1)" without a name in the admin's language; a row without `slug` throws after the name was changed (LISTCOPY).
10. offer-wizard.component.html:170,194 — placeholder "yyyy-mm-dd", but the app's formatter (shared/DateCustomParser.ts:9-25, app.module.ts:101-104) reads and shows dd-mm-yyyy; a date typed as the placeholder says blocks Create silently (CRTDATES).
11. offer-wizard.component.ts:148-152 — the geocoding gets `offer.city`, a language map: the address reads "[object Object]" and the city check is always true (CRTCOORDS).
12. offer-wizard.component.ts:181 — the result is not checked; `Juice.request` resolves false on a 400 or no answer, so the listing opens though nothing was created (CRTDONE).
13. offer-wizard.component.ts:185 — `markAsPristine()` runs before the answer: after a failed create, leaving asks nothing (CRTUNSAVED). (Verified: only when the request is refused outright, e.g. a server error; on a 400 the listing opens anyway, see the previous item.)
14. offer-wizard.component.ts:162,177,180 — `isPrivate`, `owner_id` and top-level `password` are sent but never filled (CRTSEND).
15. offer-wizard.component.html:205 — "To time" also bound to the `fromTime` control; no visible effect (values travel by ngModel). Not encoded.
16. offer-wizard.component.html:28,78,94,106,118,134 — messages that can never show (no such validators): "include_description", "You must choose category.", "include_name" under the address fields. Not encoded.

## The offer's own tabs (Details, Content, Attributes, Media, Visitors) (18)

17. `details/details/details-offers.component.html:321` — `'offers:role#update' || 'offers:role#updated'` evaluates to `offers:role#update` only; `updated` is never checked (DETSAVE: off without `update`).
18. `details/details/details-offers.component.ts:211-212` — `location !== null` lets `undefined` through, then reads `.street`: an offer stored without `location` cannot be saved, Save does nothing (DETSAVE).
19. `details/details/details-offers.component.html:21` with `.ts:136-183` — `getOffer` defaults slug and attributes but not `shortDescription`; for an offer without one the binding throws and the later fields are not filled (DETLOAD).
20. `details/details/details-offers.component.ts:177` — a city kept per language is cut to the admin's language and saved as one text, other languages lost (DETLOAD, Tests). May be meant; AMG branches keep it per language.
21. `details/details/details-offers.component.ts:252-255` — after Save the page reloads whatever the backend answered; a refusal is never shown (DETSAVE).
22. `details/details/details-offers.component.html:296-304` — the preview example always uses `/de-de/` and the backend's address as host, while the link's slugs are in the admin's language (DETPREVIEW).
23. `shared/tokens/angular-editor-config.token.ts` with `details/content/content-offers.component.ts:70-71` — the editor config is one shared root object; Content sets its `upload` on it, so the Attributes tab's html editors upload to whatever screen set it last and fail (TypeError) before any did (ATTRHTML).
24. `offers.route.module.ts` — Content, Media and Visitors have the unsaved-changes guard but no form it can see (`advanceForm` in Content is never bound), so they never ask (CONTLEAVE, MEDIALEAVE, VISLEAVE). The root's OFFUNSAVED lists them as asking; I did not satisfy OFFUNSAVED from them.
25. `details/content/content-offers.component.ts:128-130` — "Additional information" Save sends the whole attributes as read when the tab opened; `updateOffer` sets them whole, overwriting later attribute changes and storing attribute dates as texts (CONTSAVE).
26. `details/attributes/attributes-offer.component.ts:98` — `attr.name[0]` on a per-language name gives undefined; the label shows only ":" (ATTRFIELDS).
27. `details/attributes/attributes-offer.component.ts:82-85` — breadcrumb "Offers" (not "Offer") links to `/main/article` (ATTRCRUMB).
28. `details/attributes/attributes-offer.component.ts:128` — `Object.keys(offer.attributes)` throws for an offer without attributes; the form is not set up (ATTRLOAD).
29. `details/attributes/attributes-offer.component.html:39` with `.ts:137-139,161-162` — every dropdown field binds the one `category` property; only a field with property `category` loads its value, all save the same choice (ATTRDROPDOWN).
30. `details/visitors/visitor-offers.component.ts:38-41` — `changePage` returns `[]` and the backend ignores page/pageSize; page buttons do nothing (VISPAGES).
31. `details/visitors/visitor-offers.component.html:19-23` — "Asset" shows the visitor's `title` (academic title) through the dictionary (VISCOLS).
32. `details/visitors/visitor-offers.component.html:31-35` — "Details" reads `row.asset`, which visitors lack; always empty (VISCOLS).
33. `details/visitors/visitor-offers.component.html:40-49` with `.ts:63-83` — `deactivate` and `edit` are commented out; the buttons do nothing (VISACTIONS).
34. `details/visitors/visitor-offers.component.ts:89-93` — when the visitors cannot be read the spinner stays for good (VISLOAD).

## Articles tab and the "Edit article" dialog (details, description, attributes, media) (22)

35. `details/article/create-dialog/article-wizard.component.html:8` — `(submit)` is the form's native submit event (the form has no `submit` output): Enter shows "Article created", sends `addArticle(offer, undefined)`, and the article the form creates is not added (ARTCREATEENTER).
36. `create-dialog/article-wizard.component.ts:51-57` — `addArticle`'s answer unchecked; "Article created" shows even when adding fails (ARTCREATE).
37. `add-offer/add-article.component.ts:70` — "Add" with nothing chosen throws on `for…of undefined`; spins forever (ARTADD).
38. `add-offer/add-article.component.ts:53` — offer articles read with `{}` = not archived only: archived articles of the offer can be chosen and added twice (ARTADD). **Withdrawn (2026-12-01):** the dialog's list comes from `juicecommerce:articles#fetch`, which leaves archived articles out, so it never offers them; nothing visible to fix.
39. `details/article/article-offer.component.ts:142,316-320` — sort reads the list, then `mapOrder` restores the offer's order: sorting has no visible effect; Short description's sort prop comes from the translated header (ARTORDER).
40. `article-offer.component.html:20` + `.ts:295-310` — "Show archived" uses `changePage`: raw rows (no availability, price, order) and `this.options.filters.archived` never updated, so later reads ignore the switch (ARTARCHIVED).
41. `article-offer.component.ts:323-365` — move saves only the listed ids as `articles`: archived articles drop out of the offer (ARTMOVE).
42. `article-offer.component.ts:400-404` — failed `put` toasts `createdArticle.error` (undefined) instead of `result.error`; `copy` mutates the row, so a second copy of it after a refusal does nothing (ARTCOPY).
43. `article-offer.component.ts:285-287` — transfer uses `article.quantity` and `article.attributes.asset.id`, which listed rows lack (asset sent undefined, no max); without `attributes.asset` it throws after opening and the dialog offers no methods (ARTTRANSFER).
44. `article-offer.component.ts:148-151` — `calculateTotalQuantity` throws for an article without stocks/attributes: empty Availability (ARTFIGURES).
45. `article-offer.component.ts:244,289` — Escape dismisses Edit/Transfer; `result.then` without catch: no re-read, unhandled rejection (ARTOPEN, ARTTRANSFER).
46. `details-article/article-details.component.html:11,106,110` — `navChange` stores numeric tab ids, so the `'booking'`/`'media'`/`'schedule'` checks never hide anything: Close and Save show on every tab (EDITFOOT).
47. `details-article/article-details.component.ts:79-84` — Save on Schedule (`callbacks.schedule` null, no `[save]` bound) and Booking (`callbacks.booking` undefined) throws and spins forever; same before the article is read (EDITSAVE).
48. `details-article/details/details-article.component.html:31` — VAT `(change)` reads `$event[0].data.value`; ng-select emits the item: TypeError, choosing a VAT works nothing out (ADETPRICE).
49. `details/details-article.component.ts:139-144` + backend `updateArticle` (`article[property] = …`) — sends `attributes: {startDate, endDate}` only and the backend replaces all attributes: asset, delivery, projectId … are lost (ADETSAVE). amg-production merges them. Fix as AMG's production branch does: Details sends the attributes it holds, with the dates set. The backend stores them as sent, so an id inside them (the asset link's `_id`) is stored as text.
50. `details/details-article.component.ts:121` — emptied Net (null) throws on `toFixed`: nothing saved; save result never shown (ADETSAVE).
51. `details/details-article.component.ts:93` — article without `attributes` throws in ngOnInit: no dates, no Public (ADETFORM).
52. `description/content-details.component.ts:61` — `output` set only on a change: Save without a change throws, nothing saved; no notice either way (ADESCSAVE).
53. Shared editor config (`shared/tokens/angular-editor-config.token.ts`) is one root object; `offers/details/content/content-offers.component.ts:70-71`, `amg-contents.component.ts:73-74`, billboards `content-tabs.component.ts:47`, pages `details-content.component.ts:95`, certificate templates `:45,48` overwrite `upload`. This tab sets none: images go to whichever screen set it last (e.g. another offer's `/juicebox/offers/upload-image/:offerId`), and before that nothing is inserted (default `upload` returns nothing). Encoded the tab's own: nothing inserted (ADESCIMAGE).
54. `attributes-article/attributes-article.component.ts:117` — `_article.attributes = form.value` overwrites the dialog's shared article: Details opened after shows no dates and its next save stores empty dates (AATTRSAVE).
55. `attributes-article.component.ts:95-101,135-139` — `zoho_sync` never shown; with `checkZoho` the control is disabled so never sent; without it sent as "" (AATTRZOHO). (Corrected: a `zoho_sync` field the project configures is shown; the fix shows Zoho's answer read-only and sends no hidden empty `zoho_sync`.)
56. `attributes-article.component.ts:52,91` — no stocks: throws, no fields; `internationalization` values (objects) show "[object Object]" in a text input (AATTRLOAD, AATTRFIELDS).

## The dialog's other tabs (stocks, availability, schedule, booking, package, hardticket, visitors, related articles) (13)

57. `stocks-article.component.ts:44`, `.html:24` — an article without stocks throws (`stocks.map` / `stocks[0]`): no fields; Save changes no stock (ASTOCKNONE).
58. `availability-article.component.ts:122-123` — a date availability with one end sends the missing end as 30 Nov 1899 (`toDBDate({})`) (AAVAILSAVE). Same as articles #41, ruled fixed there.
59. `package-article.component.ts:100-114` — "Add" is never off; with nothing chosen it pushes `undefined` into the rows, the row template throws on `row.name` (APACKADD). Articles #45, ruled fixed there.
60. `package-article.component.ts:49-52` (and `:110-112`) — a held id whose article is not found pushes the empty payload as a row; the row template throws (APACKLIST).
61. `package-article.component.ts:118-121` — removes by row index from `attributes.articles` while rows are in read-answer order: the tab's copy may drop another id until reopened (APACKREMOVE). Articles #46.
62. `hardtickets-article.component.ts:84,87` — `this.vat.value` throws while typing when the first price's VAT is not configured; nothing is worked out (AHTFEE). Articles #43.
63. `hardtickets-article.component.ts:55-66` — required set only when the switch changes; and the dialog's Save calls `submit()` (`:109`) without checking the form, so empty fees are saved (AHTREQUIRED, AHTSAVE). Articles #44.
64. `visitors-article.component.html:40,46` — `deactivate()` and `edit()` are commented out (`.ts:77-97`): both buttons throw when pressed (AVISACTIONS).
65. `visitors-article.component.ts:48-51`, `.html:61` — `changePage` returns `[]`: all visitors show at once and the pager changes nothing (AVISPAGER).
66. `add-schedule-exceptions.component.ts:45` — "Create" with no day throws on `time.date.year`; `add-time.component.ts:38` — an emptied time picker throws on Save; both dialogs stay open without a message (ABOOKEXCADD, ABOOKTIMESAVE).
67. `related-articles.component.ts:83` — no answer from the backend throws on `result.error`; no notice (RELSAVE).
68. `related-articles.component.html:14,17` — labels read `title` in the admin's language: an article without a name there, or a chosen id not among the offer's articles, shows "undefined" (RELCHOICE, RELOPTIONS).
69. `related-articles.component.ts:91-101` — the typed text is built into a filter that is never used; every key re-reads the offer's articles (RELOPTIONS).

## AMG's pages (dashboard, deals, contents, vehicles, suggested events) (16)

70. amg-dashboard.component.html:270,289 — "Source" column twice; encoded twice.
71. amg-dashboard.component.html:172-177 — guest with neither role nor internal flag gets no Role cell; later values shift left.
72. amg-dashboard.component.html:250 — "Details" shows `row.name`; AMG's dashboard bookings carry `number`, no `name`, so the cell is empty.
73. amg-dashboard.component.html:285 — customer without names shows "undefined undefined".
74. amg-dashboard.component.ts:103-108,127-134 — "All" with project ID and event code returns in the project branch: filtered by project only; project/event choices also ignore the other choice and the state (ts:144-202).
75. amg-dashboard.component.html:105,124 — "Update" is a radio of the state group with value `all`: after another state was chosen it also runs filterStates("all") (a second, cached load) alongside the update.
76. amg-dashboard.component.html:333 / amg-offers.component.html:311 — pager never gets a count (`length` 0, `changePage` returns []): an empty pager; all rows on one page.
77. amg-offers.component.ts:164 — `filterList` is empty: the state buttons filter nothing.
78. amg-offers.component.html:167 — second contacts block iterates `deal.contacts` (row toggled last), not `row.contacts`.
79. amg-offers.component.ts:183-192 vs 300-311 — booked state names differ ("Gebucht | Mit Anzahlung" two spaces vs one), so the project filter and the full report count different states.
80. amg-offers.component.ts:223,268,325 — `stocks[0].total` throws for an event article without stocks; the spinner stays.
81. amg-contents.component.ts:335 — `addtional_bottom_content` typo: the Additional Bottom download is uploaded but never set. (Verified: it throws, as `addtional_bottom_content` does not exist.)
82. amg-contents.component.ts:127-128 — offer without `attributes`: assignment into undefined, the forms fail.
83. amg-contents.component.ts:183-185 — no result check: "… Saved" shows whatever the backend answers.
84. vehicles.component.ts:114-124, suggested-events.component.ts:90-100 — success toast shown at once regardless; on failure both toasts.
85. vehicles.component.ts:61,55,111 — only the first 10 vehicles (ListingComponent page size) are read; chosen ones beyond are never shown and dropped on save; chosen order shown as read, not as stored. Same with 100 offers in suggested-events.component.ts:43,66,88.

The dialog footer bug (Save on Schedule and Booking throws, the footer is never hidden) was listed by two agents; it is counted once, in the Articles group.
86. amg-offers.component.html:226 — the deals' "Details" cell shows `row.name`, which Zoho deals don't carry: always empty (found while encoding the fixes). Fix: the deal's customer's name.
87. amg-offers.component.html:24,34 with gauge.component.ts:323-338 — a report without an "Option"/"Qualifikation" or "Storniert" count gave the gauge `undefined`, which it wrote as "nan". Fixed (owner, 2026-12-03): the gauge shows 0.
88. offer-wizard.component.ts:208-216 — a child category also among the first 100 was listed twice in Categories (once read, once from its parent's children). Fixed (owner, 2026-12-03): each category once.
