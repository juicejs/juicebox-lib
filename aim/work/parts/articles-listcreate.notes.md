# articles — list and create (group `listcreate`)

## Files written
- `aim/juicebar/articles/list/juicebar.articles.list.aim` — the listing: columns, figures (quantity, gross, today's availability), sorting, paging, Name/SAP-ID/Type/switch/Channel/Events filters, remembered filters, warnings, open, Create, copy and delete (View ArticleList, Operations CopyArticle, DeleteArticle).
- `aim/juicebar/articles/create/juicebar.articles.create.aim` — the create page (View ArticleCreatePage), the shared article form (View ArticleForm), the asset dialog (View AssetSearchDialog), Operation CreateArticle, Record StockSetup, Capability LedgerAssets (`juicechain:publishers#fetch`, `juicechain:assets#fetch`, `#get`).

## Read
- Old admin master: `src/app/article/listing/*`, `src/app/shared/listing/listing.component.ts`, `src/app/article/article-wizard/**`, `src/app/article/article.service.ts`, `src/app/article/i18n/article_dictionary.ts`, `src/app/assets/components/asset-selector/**`, `asset-content`, `src/app/assets/i18n/assets_dictionary.ts`, `src/services/assets.service.ts`, `helper.service.ts` (toDBDate, prepareSearchTerm), `Juicebox.service.ts` (slugify, showToast), `src/app/categories/details/channel.service.ts`, `shared/confirmation-dialog`, `shared/auto-language`, `HasPermissionDirective`, `debounce-keyup`, `TranslationPipe`, `offers/details/article/create-dialog` (reuses the form).
- Backend: juice-modules `shop` ArticleService (fetch, createArticle, update, delete), ManagedArticle.updateArticle, ArticleProvider.fetch, StockService.getAvailableStockStrategies, NumberStockStrategy, PriceDeterminationService.getDefaultPrice; `juicechain` AssetProvider (title filter); cs-juicecommerce ArticleProviderMiddleware (channel `$in`, `active`/`public` terms).

## Fixed on the owner's ruling (2026-11-30)
1. Type (CRTTYPE): the first configured type is chosen by its `name` and sent as such.
2. `delivery` (CRTSEND): no longer sent; the form has no field for it. Chosen as closest to the old screen; adding a field would be new.
3. Type without strategies (CRTTYPE, CRTSTOCK): no stock type, no parameter, "Create" off; no failure.
4. Clearing (CRTTYPE, CRTSTOCK, CRTPRICE): clearing the type resets as a type change does and leaves no strategy; clearing the stock type leaves no parameter; clearing VAT works nothing out. "Create" stays off in each case. Chosen as closest; the old intent on clearing is not evident.
5. Type change (CRTTYPE): clears the asset, its quantity limit, the parameter values typed, "Available quantity:" and the calendar hint.
6. Ticket parameters (CRTSTOCK, CRTCURRENCY, Layout): number/text parameters once, under the stock type as for every type; the row under the form holds Currency and the asset field. Placement chosen as closest to the old screen.
7. Gross (CRTVALID): an empty, touched Gross shows only "You must include price."; the invalid-price message belonged to a pattern check the form does not have and no longer shows.
8. No answer (CRTDONE): "Error" shows without a reason and the form stays. Chosen as closest.
9. "Choose" (CRTASSETDLG): off until an asset is selected.
10. No publisher (CRTASSETDLG): the dialog lists no assets, without failing.
11. Asset kind (CRTASSET, CRTASSETDLG): keyed by name: ticket, voucher, coupon by their own kind; any other type the last of the four kinds the configuration has (the old loop's evident intent).
12. Title (CRTASSETDLG): the asset's title in the admin's language, else its content title.
13. Paging (CRTASSETDLG): 10 to a page with a pagination where more than 10 match (the old dialog's own pagination: up to ten numbers, ellipses); a new search starts on page 1.
14. Quantity (LISTCOLS, LISTNOCONF): one column, shown where either old column showed; the "Article Quantity" hint only without `removeQuantity`, as before.
15. Sorting (LISTSORT): Quantity does not sort; Status sorts by `active`, the stored field it shows.
16. Events (LISTEVENTS): filters only the page's rows, never sent to the backend, page unchanged; it keeps filtering after a re-read while the text stands (chosen as closest to what the screen shows); a name in any language matches, and the link shows English/German as before, else the first language.
17. Type/channel (LISTTYPE, LISTCHANNEL): choosing lists from page 1; clearing one drops only that one, also from page 1 (chosen for consistency with the other filters).
18. Channels (LISTCHANNEL, LISTCOLS, LISTFIGURES): channels not read → empty listing; an article whose channel is not configured shows no channel code and no currency.
19. No stocks (LISTFIGURES, LISTCOPY): no availability shown; a copy is sent without a stock. Flag: the old backend's `createArticle` reads `data.stocks.strategy`, so it will likely refuse such a copy (nothing shows, as for any failed copy).

## For the owner (not a bug of the old admin)
- The root's ARTCONFIG says `showPublicStatus` "is read and has no effect". In the listing it does: the missing-translation warning (article-listing.component.ts:539-549). Encoded in LISTWARN; the root's wording needs a ruling.

## Labels the dictionary lacks or hard-coded English
- `stock_type` is missing from the article dictionary (shows "@stock_type"); stock parameter names other than total, purchaseLimit, ticket, voucher, coupon and asset show as "@<name>".
- Hard-coded: listing headers "SAP-ID", "Channel", "Status", "Public"; "Missing name translation" from auto-language; the date placeholder "yyyy-mm-dd".
- From other dictionaries: the asset dialog's labels come from the old assets dictionary (select_ticket, search_assets, tickets, package, vouchers, coupons, title, tags, content, availability, pool, actions, cancel, select = "Choose"); the delete question from the shared dictionary (are_you_sure, cancel, ok). The lib's articles dictionary needs them with all their languages.
- A backend reason the dictionary lacks shows as "@<reason>" in the create error notice.

## Dependencies the lib will need
- Offers: `juicecommerce:offers#fetchOffers` and the offer page `/main/offers/details/<id>/offer-details` (Events links); the offers module's create-article dialog embeds the lib's ArticleFormComponent.
- Carl Stahl channels: `carlstahl:channel` configurations and the user's `channelAccess` (old ChannelService.isChannelAllowed/getChannel); the lib has channel access only in the users module so far.
- An asset selector and its search dialog with the asset content display (old `src/app/assets`), none in the lib yet.
- A confirmation dialog with the shared question text; the auto-language name display with the `[EN]` code.

## Branch differences
- None of substance: amg-production differs only in unused imports; cs-v12.0.x, fc-production and davinci-36.1.0 have the same listing and wizard.
