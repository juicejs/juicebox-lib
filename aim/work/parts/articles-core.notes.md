# articles — group `core` (details, prices, attributes, description)

## Files written
- `aim/juicebar/articles/details/juicebar.articles.details.aim` — article page shell (tabs, `CSconfig`) and the Details tab: fields, categories, switches, CS fields, CS URL, Stripe check, save, breadcrumb, unsaved question; Record ChannelMapping, Capability StripeCheck.
- `aim/juicebar/articles/prices/juicebar.articles.prices.aim` — Prices tab listing, master's who-may-edit rule, add/edit dialogs with gross/net working, delete, currency list, `updatePriceandQuantity` service op; Records PriceTerm, Currency.
- `aim/juicebar/articles/attributes/juicebar.articles.attributes.aim` — Attributes tab from `juicecommerce:article:attribute`, field visibility by asset strategy, appointment/personalisation coupling, save, `removeAttributes` service op; Record ArticleAttributeField.
- `aim/juicebar/articles/description/juicebar.articles.description.aim` — Description tab: editing language, rich text editor, CS templates (`app-form-template-select`), save, unsaved question.

## Read
- Old admin (master): `src/app/article/details/details.component.*`, `details-article/**`, `prices-article/**` (incl. `currencies.ts`, 119 entries), `attributes-article/**`, `description-article/**`, `article.service.ts`, `article.route.module.ts`, `i18n/article_dictionary.ts`.
- Shared: `categories/details/channel.service.ts`, `HasChannelAccessDirective.ts`, `guards/unsaved-changes.guard.ts`, `shared/confirmation-dialog`, `shared/i18n/shared_dictionary.ts`, `shared/tokens/angular-editor-config.token.ts`, `forms/components/form-template-select`, `entities.service.ts#checkDetailsSubmitted`, `services/helper.service.ts`, `Juicebox.service.ts` (showToast, slugify, getOrganisation), `pipes/auto-language.pipe.ts`, `TranslationPipe.ts`, ngx-ui-switch 13 event order.
- Backend (juice-modules origin/master): `ArticleService.ts` (fetchById, update, updateAttributes, removeAttributes, updatePrice, deletePrice), `ManagedArticle.ts`, `models/Article.ts`. REST routes `prices/quantities` and `delete/attributes` not found locally (encoded as called).

## Fixed on the owner's ruling (2026-11-30)
Numbers as in `articles-bugs.md`; each line is the corrected behaviour now encoded. (*) = intent not evident, chose the closest to the old screen.
20. `details-article.component.html:26` — Name shows and saves the name in the editing language (DETFORM, DETSAVE).
21. `details-article.component.ts:359-369` — From + From time saved as `attributes.startDate`, End date + To time as `attributes.endDate`, local time; (*) a date without a time at 00:00 and an empty date saved as empty, as the old `toDBDate` object did (DETSAVE).
22. `details-article.component.ts:347,365` — with `filterChannel` the categories are not sent; on the owner's ruling (2026-11-30) the Categories choice shows read-only there (DETCATS, DETSAVE).
23. `details-article.component.ts:346` — with `CSconfig` the visible Public switch is what is saved (DETSAVE).
24. `details-article.component.html:137-163` — Configurable / Mother material shown once (DETCS).
25. `details-article.component.ts:306` — the Stripe check runs only when Public is switched on; switching off checks nothing (DETSTRIPE).
26. `details-article.component.ts:306` — an article without prices counts as a net of 0 in the check; no crash (DETSTRIPE).
27. `details-article.component.ts:175` — an article without stocks shows the form, without "Asset name" (DETLOAD).
28. `details-article.component.ts:371` — an emptied short description is saved as empty (DETSAVE).
29. `attributes-article.component.ts:44` — no crash without stocks; (*) such an article is treated as one whose asset has no strategy, as a stock without an asset already was (ATTRLOAD).
30. `attributes-article.component.ts:136-143` — a `training` article's internationalised fields are sent with their texts as stored; (*) kept sending them as before, unchanged (ATTRSAVE).
31. `prices-article.component.ts:191` — the row's place is dropped only after Ok; Cancel leaves the row as it was (PRICEDELETE).
32. `prices-article.component.ts:82,102,197` — delete sends the price as stored, without the computed gross or a term's currency; (*) the list still shows the term's currency for such a price (PRICEDELETE).
33. `edit-price.component.ts:46` — a price without currency (term without one) opens with Currency empty; Save stays off until one is chosen (PRICEEDIT).
34. `description-article.component.html:22,42-47` — one save per click on Save (DESCSAVE).
35. Dead code, not encoded: `prices-article.component.ts:99-105` (`found = true` outside the `if`; `availableTerms` the add dialog lacks; `canAdd` never true).

## Labels
- Missing from the dictionary (show "@key"): `article_not_shown`, `attention`, `please_select_a_term`, `price_added`, `description_updated`, `price_has_not_been_deleted` (backend error), `select_template` (forms dictionary); language codes without an entry (e.g. `fr_FR`, `it_IT`, `hr_HR`, `nl_NL`).
- Hard-coded English: tab "Hardticket", "URL", placeholders "Term", "Net", "gross", "yyyy-mm-dd", editor placeholder "Enter text here...", template names "Form Detailed - XX"/"Form Simple - XX", "Error fetching form templates, ".
- Attribute field labels are config `name`s through the article dictionary, so most show "@name" (old behaviour).

## Dependencies the lib will need
- forms: `app-form-template-select` (bound as `core/shared/components/form-template-select/form-template-select.component.ts#FormTemplateSelectComponent`, not in the lib yet).
- categories: `ChannelService` (`channel:mapping` languages and short codes, `isChannelAllowed`, channel codes, `fetchTemplates`) and `HasChannelAccessDirective` — neither is in the lib; `juicecommerce:categories#fetch`/`fetchById`.
- entities: `stripe#checkAccountDetailsSubmitted`, `entities#fetchEntityById` (organisation). assets: `juicechain:assets#get`.
- shared (lib has): confirmation dialog, `unsavedChangesGuard`, `app-rich-text-editor` (old: @kolkov/angular-editor with `ANGULAR_EDITOR_CONFIG`), datepicker/timepicker, `slugify`, `prepareSearchTerm`.
- `ArticlesService`: `get`, `put`, `updatePrices`, `deletePrice`, `updateAttributes`, `removeAttributes`, `updatePriceandQuantity`, `getCSArticleUrl`.

## Branch differences
- cs-v12.0.x: Name shows `article.name[language]`; with `CSconfig` save sends `CSpublic`; duplicate Configurable/Mother material removed; Description uses CKEditor.
- amg-production: deletes `gross` before `deletePrice`; edit button off only for a channel article not of type `training`.
- davinci-32.5.4, fc-berlin-fix: tab row is a `nav appTabList` labelled `article_navigation`.
- aitac-17.0.0: an older, much smaller version of these tabs (not compared further).

## For the owner
- Master's Description tab has no short description; it is on Details and encoded there.
- Master's Prices tab shows no quantity prices and no screen calls `removeAttributes`; both encoded as service calls only (PRICEQTY, ATTRREMOVE).
- StripeCheck binds the same site as `juicebar.companyprofile.payment#Capability:StripeAccounts`; ArticlePage binds the same component as the root's ArticlesModule view (sharing to confirm).
- Description reads `juicebar.articles.details#Record:ChannelMapping` across siblings.
