# Encoding report part: dashboard (2026-11-23)

Reverse encoding (AIM 6.5 as Studio runs it; §13) of the old juicebox's **dashboard** module into `juicebar.dashboard`, one file, from the old juicebox (master) as it is now. Added in Studio through Amy in one change (the file and the root's Children line, hash-checked before approval). **Confirmed:** on 2026-11-23 the owner sent the approval message to Amy himself and approved the draft after it was checked by hash: `approved_by: Mario`, `approved_at: 2026-11-23`.

## Files

| File | Holds |
|---|---|
| `aim/juicebar/dashboard/juicebar.dashboard.aim` | DASHROLE, DASHWIDGETS, DASHRELOAD, DASHNAV, DASHCONFIG, DASHADD; the persona `DashboardStaff`; the Records `Widget`, `WidgetRow`, `DashboardConfiguration`; the View `Dashboard`; the Operations `ReloadWidget`, `AddWidget` |
| `aim/juicebar/juicebar.aim` | one Children line |

## Method and scope

**Read:** `juicejs/juicebox` master at `c6cca1640`: `src/app/dashboard/**` (module, route, component, service, dictionary of 23 keys in English, German and Croatian), the sidebar entry in `generator/modules.json` (`dashboard`, `dashboards:role`, `fas fa-tachometer-alt`), the modules that add widgets (`finances`, `pdf`, `planning`, `trainees`, all project modules). 21 of the 24 old themes list `dashboard`.

**Client branches:** of the branches active since 2025 only `aitac-16.0.0`, `aitac-17.0.0` and `aitac-17.1.0` change the dashboard: they hard-code three trainee widgets (active trainees, active trainers, occupied trainers, read through the trainees module's members service) into the component and turn the configuration off. That is aitac's own content; in the lib aitac's trainees module adds those widgets with the dashboard service, like the other project modules. `refactoring` changes two files cosmetically.

**Left out on purpose:** the route's child that repeats the same component (it has no outlet to show in).

## Modelling notes

- The widgets' texts may hold HTML. The old page trusted them whole (`keepHtml`); on the owner's word (2026-11-23) the lib shows them through Angular's sanitizer instead, since modules put backend data into them (the pdf module the client's name, QC's planning overview backend numbers in `<h2>`), which as trusted HTML could run script in every admin's session. None of the old widgets changes: they use plain text, numbers and `<h2>`. A module that needs more (inline styles) marks its text trusted itself with `bypassSecurityTrustHtml`.
- `template` on a widget is kept in the type for the modules that set it: the old page handed the text to `ngTemplateOutlet`, which cannot show a text, so such a widget broke the page there; in the lib it shows as any other.
- The old page failed when the configuration could not be read (`result.payload.length` of nothing); the lib shows the widgets without the component and the refresh.
- `AddWidget` is reached from code, not from a screen: the project's modules call the library's dashboard service, which the lib exports.

## Where the lib differs from the old page, on purpose

- **The reload icon only reloads.** On a card with an address the old icon's click also reached the card and left the dashboard.
- **A card reloads by its place.** The old reload looked a card up by id, so of two widgets with the same id (the old finances and planning modules both use `finances`) it changed the first card with the first widget, and a widget without an id could not be reloaded.
- **The keyboard reaches a card's address** by its title, a button; the reload icon is a named button. The old cards could only be clicked.
- **An unreadable configuration** (refused, or a failed request) and a component name the project never registered leave the page with its widgets; the old page failed on both.

## Built and tried (2026-11-23)

Built from the confirmed intent with the generator (`--route dashboard --role dashboards:role`): `core/modules/dashboard/` with the page, `DashboardService` (exported in the public API with `WidgetData` and `Widget`, the old names and calls) and `TrustedHtmlPipe`; the dictionary copied whole (23 entries, English, German and Croatian, checked by script) plus `reload` for the reload button's name. The bindings were then re-pointed to it in Studio (one change, hash-checked). Six tests cover the cards, the reload, a card's link, the configured component, the refresh and an unreadable configuration. Looked at live in the playground with three temporary demo widgets (removed again): both themes and a phone's width.
