# articles — group `stock` (Media, Stocks, Availability, Schedule, Package, Hardticket, asset page)

## Files written

- `aim/juicebar/articles/media/juicebar.articles.media.aim` — Media tab: shared media component on collection `articles`, copy path, add/update/remove media, notices, breadcrumb.
- `aim/juicebar/articles/stocks/juicebar.articles.stocks.aim` — Stocks tab: columns, waiting/interest list columns, Carl Stahl channel lock, "Edit stock" with the ledger asset's limit, `updateStock`.
- `aim/juicebar/articles/availability/juicebar.articles.availability.aim` — Availability tab: "General" range, date availability passed through, `saveAvailability`; Records ArticleAvailability, AvailabilityPeriod.
- `aim/juicebar/articles/schedule/juicebar.articles.schedule.aim` — Schedule tab: dates list, "Add date" with the asset amount check, "Edit date", delete, REST `PUT /juicebox/articles/:id/schedule`; Records ArticleSchedule, ScheduleDate, ScheduleTimeFrame, TimeRange.
- `aim/juicebar/articles/package/juicebar.articles.package.aim` — Package tab: held articles, search of 10, add/remove via `update`; Record PackageContents.
- `aim/juicebar/articles/hardticket/juicebar.articles.hardticket.aim` — Hardticket tab: switch, shipping fee gross/net at the first price's VAT, `updateAttributes`; Record HardTicket.
- `aim/juicebar/articles/assets/juicebar.articles.assets.aim` — asset page at `add-asset`: asset select from the staff wallet, NFT validity times, save via `update`; Records LedgerAsset, ArticleAssetLink; Capability LedgerAssets (`juicechain:assets` get, fetch), also invoked by Stocks and Schedule.

## Read

- Old admin (master): `src/app/article/details/{media,stocks,availability,schedule,package,hardticket}-article/**`, `add-asset/**`, `details.component.html`, `article.route.module.ts`, `article.service.ts`, `i18n/article_dictionary.ts`; `src/app/media/**` (+ its dictionary); `src/services/{assets,helper,configuration,juice,Juicebox}.service.ts`; `src/app/TranslationPipe.ts`; `src/app/shared/listing/listing.component.ts`.
- Backend (juice-modules origin/master): `shop/.../article/ArticleService.ts`, `managed/ManagedArticle.ts`, `models/Article.ts`; `juicechain/.../assets/AssetService.ts` (get needs `assets:role#get`, fetch `#fetch`).
- Lib: `core/shared/components/media/media.component.ts`; aim root `juicebar.articles`, `juicebar.core`, `juicebar`, commerce/categories/companyprofile examples.

## Fixed on the owner's ruling (2026-11-30)

36. `stocks-article.component.ts:71` — the stocks are listed whenever the article has stocks, prices or not (STOCKLIST).
37. `schedule-article.component.ts:50`, `add-date.component.ts:42` — the article is taken from the answer's payload: dates list, breadcrumb set, "Add date" checks the article's asset, Add/Edit/Delete go to the article's own id (SCHEDREAD).
38. `add-asset.component.ts:59` — the article is taken from the answer's payload: its asset shows chosen, breadcrumb set, "Save" goes to the article's own id (ASSETREAD).
39. `add-asset.component.html:9` — typing sends the typed text as the name filter (ASSETSELECT).
40. `add-asset.component.html:15` — choosing an asset reads it and shows the validity times for a master asset (`master`), hides them otherwise (ASSETTIMES). Not fully evident: the page opens by type `nft` while `getTime` tests `master`; I kept both as the old code has them.
41. `availability-article.component.ts:104-105` — a missing end of the date availability is sent empty (null) and cleared (AVAILSAVE).
42. `hardticket-article.component.ts:128-130` — a refused save shows only the error, no "Success" (HTSAVE).
43. `hardticket-article.component.ts:84/90/93` — no prices or an unconfigured VAT: the tab shows as usual, nothing is worked out, Gross stays empty (HTFEE).
44. `hardticket-article.component.ts:50` — Gross and Net are required whenever the switch is on, also when opened so (HTREQUIRED).
45. `package-article.component.html:24` — "Add" is off until an article is chosen; Add's `article` input is now required (PACKADD).
46. `package-article.component.ts:134-135` — removing drops that article's id from the tab's copy, so the offer frees it again (PACKREMOVE).
47. Shared `media/media.component.ts:123` — nothing to change: the lib's media component builds the address without changing `fullPath`.

## Labels the dictionary lacks / hard-coded English

- Missing in `article_dictionary` (show as "@key"): `minimum_purchase_limit` (Stocks column, Edit stock label and placeholder), `you_must_include_a_quantity`, `stock_updated`, `availability_added`.
- Hard-coded English: Edit stock placeholders "Quantity", "Purchase limit", "Withdrawn", "Total" and "Available quantity: "; Media notices "Image was added", "Media was updated"; Add date buttons "Cancel", "Add" and "Not enough assets to issue schedule, your maximum quantity is "; "Hardticket:", "Error", "Error while saving article attributes", "Success"; date placeholders "yyyy-mm-dd".
- Never shown (no validator behind them), not encoded: `you_must_include_a_purchase_limit`, `you_must_include_minimum_purchase_limit`, "You must include a total."

## Dependencies the lib will need

- Shared media component with `enableCopyUrl`; the lib's copies a full web address (`fileUrl(fullPath, endpoint)`), the old admin copied `fullPath` as stored (MEDIACOPY) — for the owner to rule.
- `media` configuration's `articles` collection; `juicebar#Capability:MediaStorage`.
- Ledger `juicechain:assets` get/fetch (old `services/assets.service.ts`); `ticket-management/ticket.service` is not used by these screens.
- `pricing:vat` via `juicebox:configuration:service#getBySchema`; the staff member's first wallet address (`getUser().wallets[0].address`).
- Root `ArticleRoutes` UpdateSchedule; date picker and hour/minute time picker components.
- Media tab injects `EntitiesService` but never calls it: nothing needed.

## Remarks and branch differences

- Master's Schedule tab edits only from/till/quantity; weekday, time frame and `fixed` exist in the backend model only. No branch has them in the tab.
- The schedule REST route is not in juice-modules master; encoded as called, with no permission claimed for it.
- Older client branches (`aitac-*`, `cse-*`, `eq-*`, `mbt-*` and others): no copy-URL button on Media, no "Shipping fee" heading on Hardticket.
- `cse-*`, `eq-*`, `mbt-*` also: no Total column, Total hidden in Edit stock, no waiting/interest list columns.
