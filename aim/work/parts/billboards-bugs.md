# Billboards: old-frontend bugs, verified (2026-12-03)

Found by the two encoding agents (pages, tabs), each checked by me in master. Only defects visible in the old frontend itself count: no assumptions about any backend (owner, 2026-12-03). Old paths under `~/radni/juicebox/src/app/billboards/`; line numbers as the agents gave them. The intents encode the old behaviour until the owner rules.

## Listing
2. `listing/billboards-listing.component.html:42` — the Actions column is sortable: its header sorts by a field that does not exist (BBLISTSORT).
3. `listing/billboards-listing.component.ts:70` — after a delete the page re-inits and drops the sort, while the header still shows the arrow (BBLISTDELETE).

## Create page
4. `billboard-wizard.component.ts:36,57` — "Create" before typing a title throws (`slugify(undefined)`): nothing happens, no message (BBCRTSEND).
5. `billboard-wizard.component.ts:55-69` — the required title is never checked: an emptied title creates a billboard with an empty title (BBCRTTITLE, BBCRTSEND).
6. `billboard-wizard.component.ts:40-43` — a user without organisation gets a hard-coded organisation id written into the signed-in user object (BBCRTSEND).
7. `billboard-wizard.component.ts:60-68` — the answer is not checked: after a refusal the page counts as saved and the listing opens (BBCRTDONE, BBCRTUNSAVED).

## Details tab
8. `details/details-billboard/details-billboard.component.ts:52` + `.html:65` — the preview link is made in the admin's language but always shown under "/de-de/" (BBDETPREVIEW).
9. `details-billboard.component.ts:198` — switching Public or Preview marks the whole form saved: earlier unsaved changes no longer trigger the question (BBDETUNSAVED).
10. `details-billboard.component.ts:163` — the form is marked saved right after sending, before the answer: after a refused save leaving asks nothing (BBDETUNSAVED).
11. `details-billboard.component.ts:123-165` — Save ignores validity: an empty title, a malformed e-mail (`.html:125` pattern) and no region (required) are sent; the red marks have no message (BBDETSAVE, BBDETCONTACT).
12. `details-billboard.component.ts:136-163` — the answer is not checked; nothing is shown or read again after Save (BBDETSAVE).

## Header page (address only)
13. `details/header-billboard/header-billboard.component.ts:115-117` — its form is bound to no field, so leaving never asks (BBHDRLEAVE; against the root's BBUNSAVED).
14. `header-billboard.component.ts:145-151` — no try/finally: a failed call leaves "Save" spinning and off (BBHDRSAVE).

## Media tab
15. `details/media-billboard/media-billboards.component.ts:44-55` — "Image was added" shows whatever `addMedia` answered; removing re-reads without checking (BBMEDADD, BBMEDREMOVE).

## Content tab
16. `billboards.route.module.ts:40` + `guards/unsaved-changes.guard.ts:33-38` — the guard looks only at the tab component's own forms; the editors sit in children, so Content never asks (BBCONTLEAVE; against the root's BBUNSAVED; offers' Content got the question by the owner's ruling of 2026-12-01).
17. `content-tabs/content-tabs.component.ts:37-57` — when the billboard can't be read: TypeError on `title`, no breadcrumb, and a Save then sends without an id (BBCONTLOAD).
18. `content-tabs.component.ts:40` — writes `upload` into the app-wide editor config; it stays for other screens' editors (BBCONTUPLOAD; same as offers' Insert image story).

## Opening times
19. `opening-times/opening-times.component.ts:128` — sets `filebrowserImageUploadUrl`, a key the editor ignores: at `opening-times-billboards` the text's image goes wherever the last editor screen pointed the shared config, or nowhere (BBTIMEUPLOAD).
20. `opening-times.component.html:58` — `(fileUploadResponse)` on the Save button never fires; `imageUploadResponse` is dead code (not encoded).
21. `opening-times.component.ts:122-126` — breadcrumb labels `profile`/`schedule` are not in the dictionary: "@profile" / "@schedule", empty link (BBTIMECRUMB).
22. `add-time/add-opening-time.component.html:2` — label `edit` is not in the dictionary: "@edit Time - Monday" (BBTIMEDIALOG).
23. `add-opening-time.component.ts:71,77` — a refused time shows a browser `alert("Invalid times")` in English, and the dialog closes anyway (BBTIMESAVE).
24. `opening-times.component.ts:174` — `result.then` without catch: closing the dialog by Escape or a click outside rejects unhandled and nothing is read again (BBTIMESAVE).

## Articles tab
25. `articles-billboard/articles-billboard.component.ts:47-53` — the articles are read without waiting: listed in answer order; a refused read lists an empty row (BBARTLOAD).
26. `articles-billboard.component.ts:55-59`, `events-billboard.component.ts:46-50` — breadcrumb "Billboards" hard-coded English, link `/main/billboard` (not an address) (BBARTCRUMB, BBEVTCRUMB).
27. `add-article/add-article.component.ts:34-63` — the dialog keeps the whole answer `{success, payload}` as the billboard: `addtoBillboard` goes without a billboard id, and the billboard's articles are never found, so none is shown off (BBARTADD, BBARTADDSEND).
29. `add-article.component.html:12` — `(keyup)="typed($event)"` searches for the KeyboardEvent, not the text (BBARTADD).
30. `add-article.component.ts:51-52` — each key re-reads the billboard into the object holding the choice: what was chosen is cleared (BBARTADD).
31. `add-article.component.ts:75` + `articles-billboard.component.ts:87-94` — the chosen ids go in as one array entry; the tab empties its list and reads that array as one id, so the billboard's articles vanish from the list (BBARTADDSEND).
32. `add-article.component.html:18-24` — two templates both claim the chosen-item slot; the first wins, so a chosen article has no × of its own (BBARTADD).

## Offers tab
33. `add-offer/add-offer.component.html:13` — `(select)` is not an output of the select: chosen offers stay offered until the next key (BBEVTADD).
34. `add-offer.component.html:24` — a chosen offer's label is `name[admin's language]` without fallback: empty for an offer without that language (BBEVTADD).
35. `events-billboard/events-billboard.component.ts:122-157` — up on the first offer puts it before the last; down on the last does nothing; both are still saved (BBEVTMOVE).
36. `events-billboard.component.ts:17-21,43-50` — when the billboard can't be read, its placeholder goes to `getOffer`, then TypeError on `title`: no breadcrumb (BBEVTLOAD).

## Withdrawn (they rested on what one local backend does; other backends may differ)
- (#1) the listing's sort sends no `language`: what the backend then sorts by is unknown — encoded as sent.
- (#28) "Add article" sends `{article: ids}`: which key a backend reads is unknown — encoded as sent.
- (pages #12) Details asks the categories with `{filters: {parents: true}}`; no backend here reads that filter, but another backend may: encoded as called, not a bug.
