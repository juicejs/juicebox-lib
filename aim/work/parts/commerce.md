# Encoding report part: commerce and assets (2026-11-22)

Reverse encoding (AIM 6.5 as Studio runs it; §13) of the old juicebox's **commerce** admin module into `juicebar.commerce` and five children, of the old **Assets** sidebar entry into `juicebar.assets`, and one change to the confirmed `juicebar.entities.details` for the tab order the owner asked for. From the old juicebox (master) and the backend as they are now. Added in Studio through Amy on 2026-11-22 in two changes, each checked file by file against the local text by hash before it was approved: the seven new files and the root's Children lines (8 operations; Amy asked for the end of the items file, which the attachment had cut, and got it), then the customers details file (1 operation). The accepted texts are hash-equal to the local files. **Confirmed.** On 2026-11-22 the owner sent "Record Mario's approval …" to Amy himself and approved the draft after its eight files were checked against the expected text by hash: the seven new files carry `approved_by: Mario` and `approved_at: 2026-11-22`, and the changed customers details file `approved_at: 2026-11-22`. The `provenance: inferred` lines inside the Bindings blocks stay; the bindings name the old admin until the lib's code exists.

**The owner's rulings this rests on (2026-11-22):**

- Commerce moves into the lib. The old `assets` folder is no module: its pages were removed in 2022 (`d69227a30` "Removing assets module", `aafb227d0` "Removing assets details"), and what is left are parts other modules show inside their screens. Those parts come **with the module that shows them**: commerce brings its item pickers now; ticket-management, coupons, offers and the others bring theirs when they move.
- The empty Assets entry stays as it was (`/main/assets`, `assets:role`).
- Tabs that one module adds to another's page are added by the module itself (as the old `registerDynamicTab` did), and stand in the **old order**.
- Packages are a preference, not a rule: a maintained package may be used where writing the piece is hard or pointless.

## Files

| File | Holds |
|---|---|
| `aim/juicebar/commerce/juicebar.commerce.aim` | the shared rules (COMROLE, COMSESSION, COMORG, COMWORKFLOW, COMAMG, COMEUR); the persona `OrderEditor`; the Records `Order`, `OrderCustomer`, `OrderItem`, `ItemDiscount`, `OrderTotals`, `OrderWorkflow`, `StateLogEntry`, `StateResult`, `OrderPayment`, `OrderAddress`, `WorkflowDefinition`, `WorkflowStateDefinition`, `OrderAttributeField`, `Article`, `ArticleStock`, `ArticlePrice`, `Offer`, `LedgerAsset`, `AssetStrategy`; the Capabilities `Workflows`, `Invoices`, `Articles`, `Offers`, `LedgerAssets`, `TicketAvailability`, `Calendars`, `Seating` |
| `commerce/list/` | the listing with its filters, and the Create new dialog |
| `commerce/details/` | the order's tabs, the Details tab (state, paid switch, invoice), the Customer tab, the State logs tab |
| `commerce/attributes/` | the order's attribute values, and adding an attribute field |
| `commerce/items/` | the items, printing tickets, removing an item, and the Add item dialog with the voucher, calendar-ticket and seat pickers and the personalisation |
| `commerce/purchases/` | the Purchases tab commerce adds to a customer's page |
| `aim/juicebar/assets/juicebar.assets.aim` | the empty Assets entry |
| `aim/juicebar/juicebar.aim` | two Children lines |
| `aim/juicebar/entities/details/juicebar.entities.details.aim` | **changed**: DETTABS and one Display bullet of `CustomerDetails` (tabs added by other modules in their old places); this file is confirmed, so the change goes through Amy |

The local check (references, requirement coverage, no `satisfies` on Actions, Children lists) passes over all 47 files.

## Method and scope

**Read:**

- The old juicebox, `juicejs/juicebox` master at `c6cca1640`: `src/app/commerce/**` (module, routes, service, listing, create dialog, the order page and its five tabs, the attribute dialog, the add-item dialog with `canAddToCart` and the personalisation dialog, the Purchases extension, the dictionary), `src/services/workflows.service.ts`, `src/app/assets/components/asset-params/**` (the wrapper and the voucher, calendar-ticket and seating-ticket pickers), `src/services/assets.service.ts#get`, the sidebar entries in `generator/modules.json` (`commerce`, `commerces:role`, `fa-cash-register`; `assets`, `assets:role`, `fa-university`), the generator's sidebar template, and the customer page's tab bar (`entities/details/details.component.html`).
- The client branches: no branch active since 2025 changes `src/app/commerce` or `src/app/assets` against master (three-dot diffs of amg-production, fc-production, cs-v16.6.x, aitac-17.1.0, diebayerische-production; the branch-only commits are merges). `refactoring` has no `assets` folder at all.
- The backend, `juicejs/juice-modules` master at `b823636d`: `packages/shop/src/services/commerce/CommerceService.ts` and `ACommerceItems.ts` (the remotable methods, their permissions and what they store), `packages/juicebox/src/services/workflow/WorkflowService.ts` (session only), `packages/shop/src/services/invoices/InvoiceService.ts#generateInvoice` (`invoice:role`), `packages/juicechain/src/services/assets/AssetService.ts#generateOfflineTicket` (`assets:role` + `update`).

**Left out on purpose:**

- `StatesCommerceComponent`: an empty component no route or template uses.
- Developer leftovers: the commented-out customer column of the items and payment column of the listing, the State logs' empty Actions column, the items' unused `getDate`, the commented-out paid-info save button.
- The paginators of the Items and State logs tabs: they never paged (every row showed), so the lists are one page.
- The other asset parts (asset content, details, owners, tickets, transfer and return dialogs, owner attachments, asset selector): they come with ticket-management, coupons, offers and the others.

## Modelling notes

- **Backend rules are encoded as they are** (as for communications): `get` reads an order of any organisation (COMORG); moving an order's state and reading its next states need only a session (COMSESSION); adding an item needs only the role, removing one `delete`.
- **Attribute values are stored under the field's `name`**, which for a field added in the admin is the label typed there (the backend stores the typed name as the key and the label as the name). Dates go out as day, month and year, because the old conversion to a date only matched a field whose `property` equals its `name`; ATTRSAVE says exactly that.
- **What is sent stays as it was:** `hide_checkout_v2` always (the backend on master ignores it; a project's backend may read it), `required` sent empty when the switch was never touched, an item's `attributes` and `volume` being the same object (so both carry `offerId` and the persons), the order's whole record in a ticket's print payload, the create dialog's customers of type `private` sorted by last name.
- The old dictionary has no English text for some keys (`updated`, `error_saving_changes`, the pickers' `invalid-price`, `select_start_date`, `available`, `selected`): the old screens showed them after "@". The intent names them by key; the lib's dictionary takes the texts other old dictionaries have for them, else shows the same "@key".
- German words the old screens hard-code ("Vorname", "Nachname", "E-Mail Adresse", "Tel.-Nr.", "Bitte Personenanzahl eingeben") stay as they are; UILABELS puts them in the dictionary.
- The order page's header is the order number, as the lib heads every record page; the old page had none (its breadcrumb said "Details").
- **The Purchases tab and the tab order:** the lib's customers page today puts every added tab last. The changed DETTABS gives the old places (Tickets, Purchases, Participations after Media; Licence history, Bookings, Vouchers after API Access; others last). The framework gets a hook so `provideCommerce()` adds the tab itself; that is hand-coded framework, not modelled here.

## Where the lib will differ from the old admin, on purpose

Fixed, because the old code did nothing, showed the wrong thing or broke:

- **Add item** could not add anything to an order without `addOffer`: the Offer field was required even when it was not shown (since `631457d49`, June 2024). It is required only when asked.
- **Listing:** Total price showed the raw value and the formatted one; it shows "12.50 EUR" once. The Discount column sorted by the gross total; it sorts by the discount. "Hide states" put the whole selection into its own list again and sent that nested list to the backend, and the × on a chosen state called a method that did not exist; it hides exactly the states chosen. Clearing "Payment Method" also cleared the state filter; each clear drops only its own filter.
- **Failures are told:** creating an order and saving attribute values showed nothing when the backend refused; they show its reason.
- **Details tab:** the note on manual payment showed only where the admin's language names the state "Order" or "Bestellung"; it shows for the state `order` in every language.
- **Customer tab:** Firstname, Organisation name and VAT looked editable but nothing saved them; all fields are read-only.
- **State logs** of an order without a workflow broke the tab; it shows an empty list.
- **Items:** a short description kept per language showed "[object Object]"; it shows the admin's language.
- **Calendar ticket:** the disabled days were worked out with today's year for every month shown, so another year's weekdays were wrong; they use the year shown.
- **Purchases:** the breadcrumb led to `/main/invitations`; it leads to the customers listing.
- **Seat plan:** the downloaded SVG was put into the page unchecked; scripts and event handlers are removed before it is shown. Pan and zoom use svg-pan-zoom 3.6.2 (the old package; latest, no advisories); pinch and double tap use the browser's pointer events instead of Hammer.js 2.0.8 (no release since 2016).

Kept although odd, as in the old admin: "Save" on the Details tab is not held back without a chosen state; a seat plan that cannot be read closes the add-item dialog; printing an item with fewer issued assets than units asks for the missing ones too; the Purchases tab matches orders whose customer e-mail contains the customer's.

## Built and tried (2026-11-22)

The lib's code was built from the confirmed intent the same day, and the bindings were re-pointed from the old admin to it (62 locators, each checked to exist). Looked at live on qc-staging through the playground: the listing and its filters, an order's five tabs, "Open customer", the Purchases tab on a customer (between Media and Communication), the empty Assets page, both themes. On the owner's word one test order was created there (for the existing test customer "mario 17.1"; there is no `zz_test` private customer), a training article added through "Add item" and removed again with the delete question; the order stays as an empty cart, since the admin cannot delete orders. Not tried live: the voucher, calendar-ticket and seat pickers (qc-staging has no such articles); the unit tests cover their rules and what goes out.

In Studio on 2026-11-22, in three changes checked by hash before approval (3, 4 and 1 operations): every binding re-pointed to the lib's code, model bindings added for the Records, the customers details View bound to `CUSTOMER_TAB_ORDER` and `injectCustomEntityTabs`, and the ITEMDELETE correction below. The approval marks were left as they were.

## Intent corrections found while building (sent through Amy with the bindings)

- **ITEMDELETE** says the delete question names the item and has "Delete". The old question (`completeMessage`) shows only "Are you sure you want to delete item?" with Cancel and Ok; the subject it was given never shows. The lib asks as the old one did; the intent's sentence is to be corrected.

## Next

1. Add the seven new files, the two Children lines and the changed customers file in Studio through Amy, verified by hash.
2. The owner confirms the intents.
3. Build from the confirmed intent: the framework hook for added tabs in the old order, `provideCommerce()` and `provideAssets()` from the generator (`--route commerce`, `--route assets`), the module, the pickers under `commerce/items/`, svg-pan-zoom as the lib's dependency; then re-point the bindings to the lib.
4. Try it on qc-staging through the playground, reading only: no state change, no item added or removed, no order created there unless the owner names a safe backend.
