# Notes: articles, Carl Stahl tabs (group `carlstahl`, 2026-11-30)

## Files written

- `aim/juicebar/articles/seo/juicebar.articles.seo.aim` — SEO tab: channel languages, form per language, shop address for the sitemap note, `SaveSeo` (`carlstahl:shop:article#updateSeo`), unsaved question; Records `SeoValues`, `ChannelMapping` (`channel:mapping`, also read by redirects).
- `aim/juicebar/articles/documents/juicebar.articles.documents.aim` — Documents tab: read-only list of images + documents with S3 links, paging, sorting; Record `ArticleFile`.
- `aim/juicebar/articles/deliverytime/juicebar.articles.deliverytime.aim` — Delivery time tab: read-only strategy/days per stock; Record `StockDelivery`.
- `aim/juicebar/articles/characteristics/juicebar.articles.characteristics.aim` — Characteristics tab: read-only `properties[].elements[]`, header filters, sort, paging; Records `ArticleProperty`, `Characteristic`.
- `aim/juicebar/articles/redirects/juicebar.articles.redirects.aim` — Redirects tab: tiles per language, add/edit dialogs, remove, channel access, unsaved question; Operations `AddRedirect`, `UpdateRedirect`, `RemoveRedirect`; Record `Redirect`; Capability `Media` (`media#store`).

Checker: `ok (70 intents)` after the fixes of 2026-11-30.

## Read

- Old juicebox master `c6cca1640`: `src/app/article/details/{seo,documents,deliverytime,characteristics,redirects}-article/**`, `details.component.html`, `article.route.module.ts`, `article.module.ts`, `article.service.ts`, `i18n/article_dictionary.ts`, `TranslationPipe.ts`; `categories/details/channel.service.ts`, `HasChannelAccessDirective.ts`, `guards/unsaved-changes.guard.ts`, `shared/confirmation-dialog/**`, `shared/i18n/shared_dictionary.ts`, `shared/listing/listing.component.ts`, `shared/page-size-selector/**`, `shared/auto-language/**`, `pipes/auto-language.pipe.ts`, `services/juice.service.ts#request`; ngx-datatable 20 column/sort code.
- Backend: juice-modules `ArticleService` (`fetchById`, `updateAttributes`, `updateStock`), `MediaService#store`; cs-juicecommerce `JuiceboxArticleService#updateSeo`, `utils/MultilingualAttributes.ts`, `newImport/articleMapping.ts#getDocuments`.

## Not as the task assumed (master is the reference)

- Documents: no upload, download or delete; only a list with links to `https://images.carlstahl.com/shop/…`. No call besides `fetchById`.
- Delivery time: read-only. `EditDeliverytimeComponent` is opened by nothing (its opener is commented out) and its save call is commented out ("Not editable for now"); left out. `ArticleService.updateDeliverytime` (→ `updateStock`) stays in the service under ARTSERVICE; no screen calls it.
- Characteristics: no product hierarchies, no channels, nothing saved. It reads the channel's locales and does not use them. `getPRDHAByChannel` (`fetchProductHierarchies`) is called only by categories' `edit-included-articles`.

## Fixed on the owner's ruling (2026-11-30)

Bugs 48–59 of `articles-bugs.md`; each line gives the behaviour now encoded.

- 48 `seo-article.component.ts:159` — a failed save shows `warning` + `missing_roles` where the error mentions a role (any case), else "Error" + `failed_saving_seo`; the form keeps what was typed (SEOSAVE, `SaveSeo`).
- 49 `seo-article.component.html:1` — without `cs-web-platform` the form shows, with an empty address after "Exclude from sitemaps url:" (SEOTAB, SEOURL).
- 50 `documents-article.component.html:28,34,40` — each column sorts the page's rows by what it shows: id, `fileType`, description, the language shown, `type`, the address shown (DOCPAGE). Chosen: the language and S3-URL columns sort by the derived value they show.
- 51 `documents-article.component.html:28,46` — chosen labelling: each column keeps its data and place; the second column (`fileType`, the extension or `image`) is "File type" (dictionary key `fileType`), the fifth (`type`, CS's document type such as "TECHNISCHE ZEICHNUNG") is "Document type"; "Name" keeps the description (DOCLIST).
- 52 `deliverytime-article.component.ts:57,64` — the tab lists whenever the article has stocks, prices or not; without stocks an empty list (DELIVLIST).
- 53 `characteristics-article.component.ts:50` — the breadcrumb leads to `/main/article`; its text stays "Articles Characteristics - " (CHARTAB).
- 54 `characteristics-article.component.ts:140` — an article without characteristics (no properties, or none with elements) shows an empty list, and the filters keep it empty (CHARLIST).
- 55 `redirects-article.component.ts:77` — a channel without allowed languages offers the language kept in the browser, else the admin's, and the tab works in it (REDIRLANG).
- 56 `redirects-article.component.ts:143-145` — closing Edit without saving marks the tile where the dialog's title, URL or image in the language differ from the stored tile; closing unchanged clears the mark; saving or reading the tiles again drops it (REDIRUNSAVED). Chosen: the clear/drop rules as the old code sets `touched`.
- 57 `edit-redirect-modal.component.ts:72-77` — with the image unchanged, the stored tile's title and URL in the language become the dialog's, other languages kept (REDIRUPDATE, `UpdateRedirect`).
- 58 `add-redirect-modal.component.ts:132,140` — a refused image or a failed call closes the dialog with the tab's warning "Something went wrong when adding Tile N" and "Something went wrong." (refused image) or the failure's message, then reads the tiles again (REDIRADDSEND). Chosen: the texts the old dialog already passed.
- 59 `redirects-article.component.html:77-78` and the dialogs — "Add new", "Add" and "Update" stay off while `update` access to the channel is missing, whatever their other conditions (REDIRACCESS).

## Labels

- Not in the article dictionary (old screen showed "@key"): `required`, `missing_roles`, `warning`, `success_saving_seo`, `failed_saving_seo` (SEO); `language` (Documents).
- Hard-coded English: "S3-URL"; placeholders "Characteristic", "Name", "Value"; "Tile N", "Add Tile N", "Edit Tile N", placeholders "Title", "URL"; "You have reached the maximum number of redirects"; toasts "Successfully added/edited/removed Tile N", "Something went wrong when adding Tile N", "Failed to delete Tile N", "Something went wrong with image upload", "Something went wrong", "Something went wrong."; confirm action "Remove Tile N"; "Saving" + "...". Delivery time's "No data to display" is ngx-datatable's untranslated default.
- Unsaved and remove questions use the shared dictionary ("Are you sure you want to", "Continue without saving changes", "Are you sure you want to continue without saving changes", "Cancel", "Ok").

## Dependencies the lib will need

- Unsaved-changes guard with the juicebox option `unsaved_changes_guard`; the shared confirmation dialog.
- Channel helpers (old `ChannelService`): allowed locales per channel and the locale→language code map from `channel:mapping`, channel country code from `carlstahl:channel`, `isChannelAllowed(channel, 'update')` from the user's `channelAccess`; `cs-web-platform` configuration read.
- `selectedLang` in localStorage is shared with the Details and Description tabs and with categories' Details, SEO and Redirects.
- `media#store` upload with a file body. The redirect dialogs also serve categories' Redirects tab (`type: 'category'`, saved through `updateCategory`); the categories port needs the same dialogs.
- AutoLanguage text with the "[DE]" fallback marker; page-size selector and pagination.

## Branch differences

- `cs-v16.6.x` / `cs-shop`: SEO fields not required; Redirects generalised by route data (`activeTabType`) with description and button text per tile, the list being the stored array itself; `updateDescription` (`carlstahl:shop:article#updateArticleDescription`) added to the service.
