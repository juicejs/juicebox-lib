# Articles: bugs in the old admin's frontend (2026-11-30)

Found while encoding `juicebar.articles` from the old juicebox (master). Each is encoded in the intent as the old admin behaves; the owner rules which the lib fixes. Backend calls the old admin makes that I couldn't find locally are not listed: they are ported as they are.

## Listing and create (19)

1. article-form.component.ts:113 — the type is set to the first configured type's `filter` while the select binds `name`; where the types carry no `filter`, the first type shows unchosen and the article is sent without a type unless one is chosen.
2. article-form.component.ts:226 — `attributes.delivery` is read from a form field that does not exist; it is never sent.
3. article-form.component.ts:164 — a type without stock strategies throws (`stockTypes[0].key`); the previous type's strategy and parameters stay.
4. article-form.component.html:10, :64, :117 — clearing Article type, VAT or the stock type throws (`$event` is undefined).
5. article-form.component.ts:149-166 — changing the type clears the asset but keeps its quantity limit on Quantity, the parameter values typed and the calendar / unique-ticket hints.
6. article-form.component.html:127-136 and :192-197 — for a ticket the number and text stock parameters show twice, bound to the same values.
7. article-form.component.html:45-52 — an empty, touched Gross shows both "You must include price." and the invalid-price message.
8. article-form.component.ts:234-235 — no answer from the backend (`result` null) throws reading `result.error`; no notice shows.
9. article-form.component.ts:310-312 with asset-search-modal.component.ts:167-170 — "Choose" with no row selected throws (`asset.id`); the dialog closes, nothing is chosen.
10. article-form.component.ts:301 — an organisation without a publisher among the first 200 throws; the asset dialog stays empty.
11. article-form.component.ts:107 — the asset kind is first set to a type's `filter` (`coupon`) though the dialog's buttons are keyed by name (`coupons`); a type other than ticket/voucher/coupon with an asset parameter makes the dialog's search throw.
12. asset-search-modal.component.ts:187-190 — operator precedence: Title always reads `content.title.value`; an asset with `title` but no content title throws.
13. asset-search-modal.component.html:132 — the selector never sets the count, so there is no paging: only 10 assets per search.
14. article-listing.component.html:116-136 — without `filterChannel` and `amgshop`, and without `removeQuantity`, two "Quantity" columns show.
15. article-listing.component.html:116, :132, :138 — Quantity sorts by `quantity` and Status by `status`, fields the stored articles do not have.
16. article-listing.component.ts:393-425 — the Events filter adds an `events` term to the backend filter, so the next read (page, sort, other filter) is empty until the Events text is emptied; it sets page 1 without reading; an offer without an English or German name throws (:409-410).
17. article-listing.component.ts:487-509 — choosing a type or channel keeps the page (other filters go to page 1); :519-523 clearing either one clears both.
18. article-listing.component.ts:148 — with `filterChannel` and the `carlstahl:channel` configurations not read, `channels` is undefined and the read throws; :216 an article whose channel is not configured throws too.
19. article-listing.component.ts:302 and :439-440 — an article without stocks throws: its Availability stays empty, and copying it fails.

## Details, Prices, Attributes, Description (16)

20. `details-article.component.html:26` — Name shows the name in the admin's language (`juicebox.getLanguage()`) but save writes name and slug under the editing language (`selectedLang`): with CS's language choice or a stale `selectedLang`, it overwrites another language's name.
21. `details-article.component.ts:359-369` — `attributes` is rebuilt without the `startDate`/`endDate` built at 332-355: From/End dates and times are never saved.
22. `details-article.component.ts:347,365` — categories are sent in both branches, though the comment says not with channels.
23. `details-article.component.ts:346` (+ `.html:198`) — with `CSconfig` the visible Public switch (`CSpublic`) is never sent; `public` goes as loaded.
24. `details-article.component.html:137-163` — Configurable / Mother material shown twice with `CSconfig`.
25. `details-article.component.ts:306` — `this.public` is never set from the switch, so the Stripe check also runs when Public is switched off and shows the error.
26. `details-article.component.ts:306` — `prices[0].net` throws for an article without prices; the switch stays as switched.
27. `details-article.component.ts:175` — `stocks[0].attributes` throws for an article without stocks; the form is never built (no breadcrumb either).
28. `details-article.component.ts:371` — short description sent only when not empty: clearing it is never saved.
29. `attributes-article.component.ts:44` — `stocks[0]` throws for an article without stocks; the tab stays empty.
30. `attributes-article.component.ts:136-143` — for a `training` article (fields disabled) each internationalised field is sent without its admin-language text, which the backend then loses.
31. `prices-article.component.ts:191` — `delete price.index` runs before the question; after Cancel, editing that row sends no index and the backend appends a new price.
32. `prices-article.component.ts:82,102,197` — delete sends the row with the tab's computed `gross` (and a term's currency filled in); the backend `$pull` removes only prices stored with exactly those fields, else "price_has_not_been_deleted".
33. `edit-price.component.ts:46` — `data.currency.toUpperCase()` throws for a price without currency (and term without one): the dialog stays on its spinner.
34. `description-article.component.html:22,42-47` — Save is a submit button inside a form with `(ngSubmit)`: `changeDescription()` runs twice (two updates, two notices).
35. No effect, not encoded as behaviour: `prices-article.component.ts:99-105` (`found = true` outside the `if`; `priceTermsAvailableToAdd` passed as `availableTerms`, which the add dialog lacks; `canAdd` never true).

## Media, Stocks, Availability, Schedule, Package, Hardticket, asset page (12)

36. `stocks-article/stocks-article.component.ts:71` — tests `article.prices` instead of `stocks`: an article without prices lists no stocks (STOCKLIST).
37. `schedule-article/schedule-article.component.ts:50` — keeps the whole `fetchById` result, not its `payload`: no dates listed, breadcrumb throws on `name`, and `add-date.component.ts:42` reads `attributes.asset._id` of it and throws, so "Add" throws at `asset.amount`; changes would go to `/juicebox/articles/undefined/schedule` (SCHEDREAD).
38. `add-asset/add-asset.component.ts:59` — same: the article's asset is never shown, the breadcrumb throws, "Save" sends `update` for an undefined id, which the backend refuses (ASSETREAD).
39. `add-asset/add-asset.component.html:9` — `(search)` passes ng-select's `{term, items}` object as the asset name filter (ASSETSELECT).
40. `add-asset/add-asset.component.html:15` — `(select)` is no ng-select output; `getTime` never runs on choosing, so the validity times never follow the chosen asset (ASSETTIMES).
41. `availability-article/availability-article.component.ts:104-105` — a date availability with one end saves the missing end as 30 Nov 1899 (`toDBDate({})`) (AVAILSAVE).
42. `hardticket-article/hardticket-article.component.ts:128-130` — on failure shows the error and then "Success" too (no return) (HTSAVE).
43. `hardticket-article/hardticket-article.component.ts:84` — `article.prices[0]` unguarded: no prices (with VAT rates configured) gives a blank tab; `:90/:93` `this.vat.value` throws while typing when the first price's VAT is not configured (HTSWITCH, HTFEE).
44. `hardticket-article/hardticket-article.component.ts:50` — required validators set only when the switch changes; an article opened with the switch on saves empty fees (HTREQUIRED).
45. `package-article/package-article.component.html:24` — "Add" is never off; with nothing chosen it pushes `undefined` into the rows (template throws on `row.name`) (PACKADD).
46. `package-article/package-article.component.ts:134-135` — removes by row index from `attributes.articles` while rows are in read-answer order: the local copy may drop another id until reopened; the backend is right (PACKREMOVE).
47. Shared, not this tab's: `media/media.component.ts:123` — previewing a file strips `public` from its `fullPath` in place; removing it afterwards sends the changed object, the backend's `$pull` matches nothing and the file stays without a notice. Not encoded here (core's component).

## Carl Stahl's tabs (SEO, Documents, Delivery time, Characteristics, Redirects) (12)

48. `seo-article.component.ts:159` — `handleError` calls `.search` on the Error object and throws; a failed save shows no notice (neither `missing_roles` nor `failed_saving_seo`). Encoded in SEOSAVE.
49. `seo-article.component.html:1` with `article.service.ts:315-317` — without `cs-web-platform` the address is "" and the `*ngIf` never shows the form (spinner forever). Encoded in SEOTAB.
50. `documents-article.component.html:28,34,40` — sort props: Document type sorts by `filetype` (field is `fileType`, so no change); Name and the language column sort by `type`. Encoded in DOCPAGE.
51. `documents-article.component.html:34,46` — maybe mislabelled: "Name" shows `description`, "File name" shows `type` (the document type, e.g. `GENERAL`), "Document type" shows the extension. Encoded as is.
52. `deliverytime-article.component.ts:57` — tests `prices` instead of `stocks`: an article without prices shows no delivery times. Encoded. Line 64: an article without `stocks` throws; the table stays without columns.
53. `characteristics-article.component.ts:50` — breadcrumb link `/main/articles` (the module is `/main/article`), text "Articles Characteristics - ". Encoded in CHARTAB.
54. `characteristics-article.component.ts:140` — `characteristics[0].name` throws when no element exists, also on each filter key of an article without properties. Encoded as "breaks" in CHARLIST.
55. `redirects-article.component.ts:77` — `[].push(currentLang)` gives 1; a channel without allowed locales throws on `includes`: no tiles, no languages. Encoded in REDIRLANG.
56. `redirects-article.component.ts:143-145` — the dismiss check compares the tile with itself (the dialog edits a copy), so no tile is marked and the unsaved question never comes. Encoded in REDIRUNSAVED. (Categories' copy compares with the stored tile and works.)
57. `edit-redirect-modal.component.ts:72-77` — with the image unchanged, title/URL edits are not saved where the tile has either in the language, yet "Successfully edited Tile N" shows; where it has neither, `title[lang]`/`url[lang]` get the whole multilingual object. Encoded in REDIRUPDATE.
58. `add-redirect-modal.component.ts:132,140` — a refused image or a failure dismisses with an error the tab ignores: no notice, no reread. Encoded in REDIRADDSEND.
59. `redirects-article.component.html:77-78`, `add-redirect-modal.component.html:76`, `edit-redirect-modal.component.html:79` — `hasChannelAccess` sets `disabled` once; the `[disabled]` binding clears it when its value changes. Encoded in REDIRACCESS.
