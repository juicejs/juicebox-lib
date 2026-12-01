# Encoding report part: articles (2026-11-30)

Reverse encoding (AIM 6.4, §13) of the old juicebox's **article** admin module into `juicebar.articles` and 18 children, from the old juicebox (master) and the backend as they are now. The root was written by me; the children were drafted by four helper agents from one brief (`listcreate`, `core`, `stock`, `carlstahl`) and reviewed by me. Their detailed notes are `articles-listcreate.notes.md`, `articles-core.notes.md`, `articles-stock.notes.md` and `articles-carlstahl.notes.md`; the bug list ruled on is `articles-bugs.md`.

Chosen on 2026-11-30 together with offers and billboards ("i think multiple projects use those"): the three services live in juice-modules `packages/shop` (`ArticleService`, `OfferService`, `BillboardService`, each installing its role), and Shop runs in AMG, Carl Stahl, Quality Circle (and the aitac platform), VisitorApp and TTM. Order: articles, then offers (whose article editor reuses this module's form), then billboards.

## Files

| File | Holds |
|---|---|
| `articles/juicebar.articles.aim` | ARTROLE, ARTADDR, ARTTABS, ARTUNSAVED, ARTCONFIG, ARTVAT, ARTCHANNEL, ARTSERVICE; `Persona: ArticleEditor`; Records `Article`, `ArticlePrice`, `PriceQuantity`, `ArticleStock`, `ArticlesConfiguration`, `ArticleType`, `VatRate`; Views `ArticlesModule`, `ArticlesService`; Capabilities `ArticleRoutes`, `Offers`, `StockStrategies`, `CarlStahlShop` |
| `articles/list/…` | the listing: columns, filters (type, archived, inactive, private, channels, Events), sorting, paging, copy, delete, missing-translation warning |
| `articles/create/…` | the create page and the article form (reused by offers), stock strategies and parameters, the asset dialog, `Capability: LedgerAssets` |
| `articles/details/…` | the opened article and its tabs, the Details tab, the Stripe check, Carl Stahl's article address, `Record: ChannelMapping` |
| `articles/prices/…`, `attributes/…`, `description/…` | the Prices tab and its dialogs, the Attributes tab, the Description tab (with Carl Stahl's templates) |
| `articles/media/…`, `stocks/…`, `availability/…`, `schedule/…`, `package/…`, `hardticket/…`, `assets/…` | Media, Stocks, Availability, Schedule (type `schedule`), Package (type `package`), Hardticket (without `CSconfig`), and the asset page `add-asset` |
| `articles/seo/…`, `documents/…`, `deliverytime/…`, `characteristics/…`, `redirects/…` | Carl Stahl's tabs, shown with `CSconfig` |
| `juicebar.aim` | one Children line |

## Method and scope

**Read:** the old juicebox master `src/app/article/**` (every tab, dialog and the service), the shared parts it uses (`categories/details/channel.service.ts`, `HasChannelAccessDirective`, `assets/components/asset-selector/**`, `forms/` form-template select, `media/`, the unsaved-changes guard, the shared confirmation dialog and dictionaries), the client branches (only Carl Stahl's `cs-*`, AMG's and the QC family's differ, see the notes), the backend juice-modules master (`shop` ArticleService, ManagedArticle, Article model, StockService, Offers; `juicechain` assets and publishers) and Carl Stahl's `cs-juicecommerce` for its SEO service.

**Backend calls not found in the repos I can read** (REST `PUT /juicebox/articles/:id/schedule`, `PUT /juicebox/articles/prices/quantities/:id`, `PUT /juicebox/articles/delete/attributes/:id`, and the like) are encoded as the old admin calls them: other backends have them (owner, 2026-11-30).

**Left out on purpose:** the old service's commented-out lottery calls; the unused `i18n/just_a_test.ts`; dead code in the Prices tab (`canAdd`, `priceTermsAvailableToAdd`); Delivery time's edit dialog, which nothing opens on master.

## Modelling notes

- The lib's `ArticlesService` is public and keeps the old `ArticleService`'s calls and arguments (ARTSERVICE): offers, billboards, marketing, bookings and others use it.
- Carl Stahl's parts come with the module (the rule of 2026-11-09), switched by `CSconfig` / `filterChannel` as on master. They need the old `ChannelService` (channels, `channel:mapping` languages, channel access) and the `HasChannelAccessDirective`, which the lib's categories port does not have yet (question 1 of the 2026-11-11 report is still open); they come with articles. The redirect dialogs are shared with categories' Redirects tab.
- The asset selector and its search dialog (old `src/app/assets`) come with articles (asset parts come with the module that embeds them, 2026-11-22).
- The form-template select of the old forms module comes with the Description tab.
- Master's Schedule tab edits start, end and quantity only; the weekdays, time frames and `fixed` of the backend model are not on any screen.
- Media: the lib's shared media component copies a file's full web address where the old admin copied the stored path (MEDIACOPY); the lib's component is kept as it is.

## Where the lib differs from the old admin, on purpose

- **The 59 old-frontend bugs** listed in `articles-bugs.md` are fixed on the owner's ruling of 2026-11-30 ("fix them all"), after I checked every one in the code (all real; #1, #11 and #32 depend on the data; #35 is dead code, not ported; #47 is in the old shared media component and the lib's component already does it right). Each group's notes file lists the corrected behaviour now encoded, and marks the few cases where the intended behaviour had to be chosen.
- **Categories under the channel filter** are shown read-only on the Details tab, on the owner's ruling of 2026-11-30: the old tab sent them although its own comment says they must not change there.
- `showPublicStatus` switches the listing's missing-translation warning (I had first written that it does nothing).
- Labels the old dictionary lacked (`stock_type`, `minimum_purchase_limit`, `article_not_shown`, `attention`, `missing_roles` …) and English texts written in the templates come from the module's dictionary, with the texts the old juicebox's other dictionaries have for them, else in English only.
