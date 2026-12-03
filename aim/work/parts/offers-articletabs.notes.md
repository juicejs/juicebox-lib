# offers — group `articletabs` (tabs of the "Edit article" dialog)

## Files written
- `aim/juicebar/offers/articlestocks/juicebar.offers.articlestocks.aim` — Stocks: first stock as a form, attributes read-only, sent by the dialog's Save via `juicecommerce:articles#updateStock`; Record FirstStockChange.
- `aim/juicebar/offers/articleavailability/juicebar.offers.articleavailability.aim` — Availability (`articles:role#availability`): "General" range, date availability passed through, `juicecommerce:offers#postAvailability`, breadcrumb.
- `aim/juicebar/offers/articleschedule/juicebar.offers.articleschedule.aim` — Schedule: dates list, the articles module's Add/Edit date dialogs, delete, `PUT /juicebox/articles/:id/schedule`, breadcrumb.
- `aim/juicebar/offers/articlebooking/juicebar.offers.articlebooking.aim` — Booking: weekday times, add/edit time dialog, slot size/volume, exceptions (add dialog, delete with question); Records BookingCalendar, CalendarTime, CalendarException.
- `aim/juicebar/offers/articlepackage/juicebar.offers.articlepackage.aim` — Package: held articles, search of 10, add/remove via `juicecommerce:offers#updateArticle`.
- `aim/juicebar/offers/articlehardticket/juicebar.offers.articlehardticket.aim` — Hardticket: switch, gross/net shipping fee at the first price's VAT, `juicecommerce:offers#updateArticleAttributes`.
- `aim/juicebar/offers/articlevisitors/juicebar.offers.articlevisitors.aim` — Visitors: `fetchArticleVisitors(0, 100, id)`, columns, pager of 10 on the client, no action buttons; Record ArticleVisitor.
- `aim/juicebar/offers/relatedarticles/juicebar.offers.relatedarticles.aim` — Related Articles: multi-choice of the offer's articles, saved via `juicecommerce:articles#updateAttributes`; Record RelatedArticles.

## Read
- Old admin (master): `src/app/offers/details-article/{article-details.component.*, stocks,availability,schedule,booking(+add-time, add-schedule-exceptions),package,hardtickets,visitors-article, related-articles}/**`, `offers.service.ts`, `offers.module.ts`, `i18n/*`; `src/app/article/{article.service.ts, details/schedule-article/{add-date,edit-date}/**, details/{package,hardticket,availability}-article/**}`; `src/app/shared/{confirmation-dialog,auto-language,listing,i18n}/**`, `src/app/assets/components/asset-content/**`, `src/app/HasPermissionHideDirective.ts`, `src/services/{helper,Juicebox}.service.ts`, `src/app/TranslationPipe.ts`.
- Backend (juice-modules origin/master): `shop/.../offers/OfferService.ts` (getArticle, postAvailability, updateArticle, updateArticleAttributes, getArticles, getCalendar, updateCalendar, fetchArticleVisitors, getArticleOwners), `article/ArticleService.ts` + `managed/ManagedArticle.ts` (updateStock, fetch, fetchById, updateAttributes), `calendar/model/Calendar.ts`.
- Lib: articles schedule dialogs, `shared/components/{asset-selector/asset-content.ts, confirmation-dialog}`; aim: root offers, articles intents (+ `articles-bugs.md` rulings), entities, commerce/items.

## Fixed on the owner's ruling (2026-12-01) — 14 (offers-bugs #57–69, my #3 fixed in editarticle)
1. `stocks-article.component.ts:44`, `.html:24` — an article without stocks throws (`stocks.map` / `stocks[0]`): no fields; Save changes no stock (ASTOCKNONE). → Fix (#57): no fields and Save sends nothing, without throwing (ASTOCKNONE).
2. `availability-article.component.ts:122-123` — a date availability with one end sends the missing end as 30 Nov 1899 (`toDBDate({})`) (AAVAILSAVE). Same as articles #41, ruled fixed there. → Fix (#58): the missing end is sent empty and cleared, as articles AVAILSAVE (AAVAILSAVE).
3. `article-details.component.html:11` with `:106`, `:110`, `.ts:80`, `:83` — `navChange` stores the numeric nav id, so the footer is never hidden on Booking nor Save on Media/Schedule; Save on Schedule (`callbacks.schedule` null) and Booking (`callbacks.booking` undefined) throws and its spinner never stops (`promiseBtn` stays true). The dialog's footer is editarticle's; my tabs encode only "Save saves nothing here". → Fix: in editarticle (no Close/Save on Booking, no Save on Media/Schedule, Save never throws); ABOOKFOOT and ASCHEDSAVE say so.
4. `package-article.component.ts:100-114` — "Add" is never off; with nothing chosen it pushes `undefined` into the rows, the row template throws on `row.name` (APACKADD). Articles #45, ruled fixed there. → Fix (#59): "Add" off until an article is chosen; `article` input required, as articles PACKADD (APACKADD).
5. `package-article.component.ts:49-52` (and `:110-112`) — a held id whose article is not found pushes the empty payload as a row; the row template throws (APACKLIST). → Fix (#60): an id whose article is not found is left out of the rows (APACKLIST).
6. `package-article.component.ts:118-121` — removes by row index from `attributes.articles` while rows are in read-answer order: the tab's copy may drop another id until reopened (APACKREMOVE). Articles #46. → Fix (#61): removing drops that article's id from the tab's copy, so it can be chosen again, as articles PACKREMOVE (APACKREMOVE).
7. `hardtickets-article.component.ts:84,87` — `this.vat.value` throws while typing when the first price's VAT is not configured; nothing is worked out (AHTFEE). Articles #43. → Fix (#62): no prices or an unconfigured VAT: the tab shows as usual, nothing worked out, Gross empty, as articles HTFEE (AHTFEE).
8. `hardtickets-article.component.ts:55-66` — required set only when the switch changes; and the dialog's Save calls `submit()` (`:109`) without checking the form, so empty fees are saved (AHTREQUIRED, AHTSAVE). Articles #44. → Fix (#63): Gross and Net required whenever the switch is on; the dialog's Save off on this tab while the form is invalid (Expects added), as articles HTREQUIRED (AHTREQUIRED, AHTSAVE).
9. `visitors-article.component.html:40,46` — `deactivate()` and `edit()` are commented out (`.ts:77-97`): both buttons throw when pressed (AVISACTIONS). → Fix (#64): the buttons and the then empty "Actions" column are not shown; `nfa` dropped from ArticleVisitor (AVISACTIONS).
10. `visitors-article.component.ts:48-51`, `.html:61` — `changePage` returns `[]`: all visitors show at once and the pager changes nothing (AVISPAGER). → Fix (#65): rows paged on the client, 10 a page; choosing a page shows it (AVISLIST, AVISPAGER).
11. `add-schedule-exceptions.component.ts:45` — "Create" with no day throws on `time.date.year`; `add-time.component.ts:38` — an emptied time picker throws on Save; both dialogs stay open without a message (ABOOKEXCADD, ABOOKTIMESAVE). → Fix (#66): "Create" off until a day is chosen and both times are full; the time dialog's "Save" off while a time is incomplete (ABOOKEXCADD, ABOOKTIME).
12. `related-articles.component.ts:83` — no answer from the backend throws on `result.error`; no notice (RELSAVE). → Fix (#67): no answer shows the notice titled "@error" without a text (RELSAVE).
13. `related-articles.component.html:14,17` — labels read `title` in the admin's language: an article without a name there, or a chosen id not among the offer's articles, shows "undefined" (RELCHOICE, RELOPTIONS). → Fix (#68): labels fall back to the name in its first language; a chosen article not among the offer's shows the name read on opening (RELCHOICE, RELOPTIONS).
14. `related-articles.component.ts:91-101` — the typed text is built into a filter that is never used; every key re-reads the offer's articles (RELOPTIONS). → Fix (#69): typing narrows the offer's articles to names containing the text, ignoring case; read once on opening (RELOPTIONS).
- Not counted: Visitors' "Asset" and "Details" read `title`/`asset`, which master's backend owners (customers) don't carry, so both stay empty there; encoded as read.

## Labels
- Missing in `offers_dictionary` (show "@key"): `time`, `add_schedule_exception`, `no_data_to_display`, `error`, `include_price`, `invalid_price_only_numbers_no_special_characters`; stock attribute keys it lacks.
- Hard-coded English: "Hardticket:", "Edit", "Slot size", "Slot volume", the Booking tab's "Save", "Schedule exception" (question), "yyyy-mm-dd", "Error while saving article attributes", "Success" (Hardticket), notice titles "success"/"error" (Booking, lower case).
- Dictionary quirks kept: `from`/`till` read "Start date"/"End date"; `save` is " Save"; the Schedule breadcrumb and the Add/Edit date dialogs use the articles dictionary.

## Dependencies
- Articles module: `AddDateDialogComponent`, `EditDateDialogComponent`, `ArticleRoutes` UpdateSchedule, `juicecommerce:articles` fetch/fetchById/updateStock/updateAttributes, `pricing:vat` through the configuration service; records of `juicebar.articles(.availability/.schedule/.package/.hardticket)`.
- Shared: confirmation dialog, `assetContentItems`, date and hour/minute pickers, an inline month calendar (exception dialog), a multi-select with chips (related articles). Entities: `Customer` (visitors).
- Defined here, not in the root: Records FirstStockChange, BookingCalendar, CalendarTime, CalendarException, ArticleVisitor, RelatedArticles.
- Booking calls the `juicecommerce:offers` service's `getCalendar`/`updateCalendar`, not the root's HTTP routes `/juicebox/offers/calendar/...` (only the old OffersService has those; no screen calls them).
- Stocks and Related Articles save through `juicecommerce:articles`, not the offers service OFFARTICLES names; so they don't claim OFFARTICLES.

## Differences from the articles module's tabs
- Stocks: a form of the first stock saved by the dialog's Save (withdrawn sent, limits/total cut to whole numbers, attributes read-only, no notice); articles lists all stocks and edits one in "Edit stock" with the asset limit and `stock_updated`.
- Availability: labels "Start date"/"End date", no own Save (dialog's, never off), `juicecommerce:offers#postAvailability`, no notice; articles uses `saveAvailability` and `availability_added`.
- Schedule: works on the dialog's article (no own read, so articles #37 doesn't apply), labels "Start date"/"End date", Add/Edit date close on a click outside.
- Package: sends only the id (+`delete`) through `juicecommerce:offers#updateArticle`, no `public`/`archived`/language, no breadcrumb.
- Hardticket: shown whatever `CSconfig`, no "Shipping fee:" heading, saved by the dialog's Save without a validity check, error notice without title, `juicecommerce:offers#updateArticleAttributes`.

## Branch differences
- release/2.x, QC/qc-*, PLN-15, dynoco-*, matchday, frontqa-*, visitor-karneval and others: no Hardticket or Related Articles tab; Stocks without "Purchase limit (min.)" and "Total"; Availability sends an end without a date as 30 Nov 1899; Package sends the search event object as the term.
- cse-*, eq-*, mbt-*, davinci-*, sportfive-*, mhp-*: no Related Articles tab; Stocks without "Total". visitor-karneval also has no Visitors tab.
