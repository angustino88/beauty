# LabMango design system

All colours live in `src/shared/styles/tokens.css` as `--lm-*` variables with a
light and a dark value. Components never hard-code colours and never check the
theme. The root element selects the active palette.

## Rules

1. **Neutral first.** Pages, cards, tables, borders and text use the neutral
   tokens (`--lm-bg`, `--lm-surface*`, `--lm-text*`, `--lm-border*`).
2. **One brand accent: violet** (`--lm-primary*`). Use it for primary buttons,
   links, focus rings, selection, the active navigation item and "today".
   Only one filled primary button per toolbar.
3. **Status colours describe states.** Use `success`, `info`, `reserved`,
   `warning`, `danger`, and `neutral` for status badges, overview tiles, alerts,
   and meters.
4. **Entity types have text labels or icons.** `ResourceBadge` gives equipment
   categories a blue tint and booking dependencies a cyan tint. Sample labels
   are green and License labels are rose in both themes. The Mapping table uses neutral count buttons for equipment and licenses.
5. **Labels are written in sentence case.** Group labels, eyebrows and field
   captions use `--lm-text-xs` at medium or strong weight, never forced
   uppercase or letter-spacing, so they read like the rest of the app. Menu
   entries, page titles, buttons, dialogs and table headers follow the same
   rule: "New booking", not "New Booking". Product names and abbreviations keep
   their capitals. A menu entry and the title of the page it opens use the same
   words. Column headings in exported files stay as they are, because people
   build spreadsheets on them.
6. **Charts** use `--lm-chart-1..8` (violet first) via `useChartTheme()`; status
   charts use the status tones so a colour means the same thing everywhere.

## Status tones

| Tone      | Meaning                          | Examples                                   |
|-----------|----------------------------------|--------------------------------------------|
| success   | ready to use                     | Available, Operational, Paid, Approved     |
| info      | busy but healthy                 | In use, Planned, Ordered, In progress      |
| reserved  | committed or access-limited      | Reserved, Borrowed, Closed, Restricted     |
| warning   | needs attention soon             | Maintenance, Calibration overdue, Pending  |
| danger    | not usable, needs action         | Broken, Out of service, Lost, Overdue      |
| neutral   | out of circulation / unknown     | Retired, Transferred, Draft, Cancelled     |

The mapping lives in `src/shared/status/statusTone.ts`; render statuses with
`<StatusBadge>` (`src/shared/components/StatusBadge.tsx`).

## Type, spacing and size

Sizes live next to the colours in `tokens.css`. Use the tokens, not pixel values: every
feature stylesheet except the interactive dashboard and the games uses them
for font sizes, weights and corners.

| Group     | Tokens                                                                 |
|-----------|------------------------------------------------------------------------|
| Text      | `--lm-text-2xl` 24, `xl` 20, `lg` 16, `md` 14 (body), `sm` 13, `xs` 12, `overline` 11; KPI numbers `display` 28, the page's headline count `display-lg` 34 |
| Weight    | `--lm-weight-regular` 400, `medium` 500, `strong` 600 (never 700)      |
| Spacing   | `--lm-space-1` 4 up to `--lm-space-12` 48, on a 4px grid               |
| Radius    | `--lm-radius-xs` 4, `sm` 6, `md` 8 (controls, cards), `lg` 12 (modals), `full` |
| Controls  | `--lm-control-sm` 24, `md` 32, `lg` 40; table rows 40 or 48            |
| Icons     | `--lm-icon-sm` 14 (inline with text, small buttons), `md` 16 (buttons, menus), `lg` 20 (headers, empty states); no other sizes. One line weight, `--lm-icon-stroke` 2 (Lucide's regular weight, about 1.33px at 16px), set for every Lucide icon in `index.css`; don't pass `strokeWidth` |

## Component rules

1. **One page header.** Every top-level page starts with `PageHeader`: the
   page's sidebar icon in a 40px tinted tile, an Inter title using `tw:heading` at
   24px semibold (also used in drawers and dialogs; no serif anywhere), one line of `--lm-text-sm` description, and the page's
   buttons on the right. No box around it and no breadcrumb inside it, since
   the app shell already shows the page path. `WorkspaceHero` and the
   inventory pages render the same component. Modal and form dialogs use a 20px semibold
   Inter title above the form description.
2. **Status** always renders as the pill from `StatusBadge` or `LabStatus`:
   24px high, `xs` text at weight strong, tone background and border.
3. **Table headers** look the same everywhere: `sm` text at weight strong in
   `--lm-text-secondary` on `--lm-surface-muted`, written as the column title
   is written (no uppercase). The rule lives in `controls.css`.
   The header row stays pinned while the list scrolls: import `Table` from
   `@/components/tables/Table`, which pins it
   to whatever scrolls (the page, a modal or a drawer). Avoid
   `overflow: hidden` around a table, since it stops the header sticking;
   use `overflow: clip`.
4. **Pinned columns** show an edge shadow while the table scrolls under them,
   so people can tell more columns sit underneath.
5. **Search** uses a default button. The filled primary button stays for the
   page's main create or confirm action.
6. **Dates and times** are shown as `DD MMM YYYY, HH:mm` (24-hour), or the
   parts of it a view needs (`DD MMM YYYY`, `DD MMM, HH:mm`, `HH:mm`); the
   helpers are in `src/shared/utils/formatDate.ts`. Machine formats
   (`YYYY-MM-DD`, file names, API values) stay as they are. The calendar uses
   the same 24-hour times on its axis and its events. Date pickers take
   input in the same format they show (`DD MMM YYYY`, or `DD MMM YYYY, HH:mm`
   with time), so the field reads like the rest of the app.
   Never `toLocaleString()` or `toLocaleDateString()` for a date: they follow
   the browser's language, so the same date reads differently per person.
7. **Empty states** use `TableEmpty` from `@/shared/components/TableEmpty`,
   never a bare string: a picture (pass `image`
   for another), a short headline, one line of guidance and the next step as a
   button. Empty because of filters: "No matching …" and a Clear filters
   button. Empty because nothing exists yet: "No … yet" and the create button
   the page already has, when the person may create.
   **A failed request is not an empty list.** Check the query's error before the
   empty state: `LoadError` (`@/shared/components/LoadError`) says what did not
   load and offers Try again, and `StaleDataAlert` goes above rows that stayed on
   screen after a failed refresh. Totals that did not load show a dash, never 0.
8. **Disabled text colour** (`--lm-text-disabled`) is only for disabled
   controls and decoration. Text people need to read, such as "Not set",
   uses `--lm-text-tertiary`, which meets 4.5:1 in both themes.
9. **Focus**: anything that removes the outline replaces it with
   `box-shadow: var(--lm-focus-ring)`.
10. **Icons** come from one set: import them from `@/shared/icons`, which
    draws Lucide glyphs under the Ant icon names (`PlusOutlined`,
    `DeleteOutlined` and so on) at 1em with the shared `--lm-icon-stroke` weight, so they size and
    colour like text. Navigation and page icons can also use Lucide directly.
11. **Loading** keeps the shape of what is coming. A table's first load shows
    `TableSkeleton` (grey rows in the table's shape) as its `emptyText`, with
    the spinner off until rows exist; a refresh with rows on screen keeps
    them and shows the table's own `loading` overlay. Other content uses
    `ContentLoader`. A page waiting on a permission check or a lazy chunk shows
    `PageLoadingFallback` (header and table placeholder); waiting for the
    session shows `FullscreenLoading`. A small `Spin` is only for inline waits
    inside a select, a button or a line of status text.
12. **Controls are one size.** Buttons, inputs, selects and date pickers use
    the theme: 32px high, 14px text, buttons at medium weight. Pages don't set
    their own height, font size or weight on `.ant-btn`, `.ant-input`,
    `.ant-select` or `.ant-picker`, so a header button and a toolbar button
    match. Use `size="small"` or `size="large"` when a place needs a
    different size.
13. **Stat tiles** use the brand tile (`--lm-primary-bg` and
    `--lm-primary-fg`). A tile changes to a status tone only when its number
    needs attention, such as warning for unassigned tickets or danger for
    overdue ones.
14. **Text on colour.** A selected or active state takes one of two forms,
    and nothing in between:
    - tint: `--lm-primary-bg` fill, `--lm-primary` border, `--lm-primary-fg`
      text (chips, nav items, segmented and toggle buttons, quick picks);
    - filled: `--lm-primary` fill with `--lm-on-primary` text (a chosen
      suggestion, the primary button).
    The same holds for every tone: `--lm-<tone>-fg` on `--lm-<tone>-bg`.
    `--lm-primary` and `--lm-<tone>-solid` are for fills, borders, stripes
    and dots, never for text or icons; text and icons in a hue use the
    `-fg` token. Every text pair is at least 4.5:1 in both themes, and icons
    at least 3:1. On a booking, the person's name stays in `--lm-text`.
15. **Buttons follow the theme.** Pages don't recolour, resize or reshape
    `.ant-btn`. Use `type="primary"` for the one main action and the default
    button for the rest. Dark hero bands (Finance) are the one exception and
    only change colours.
16. **Document numbers look the same everywhere.** Ticket keys, requisition
    and receipt numbers use `DocKey` (`src/shared/components/DocKey`): the
    small monospace pill from the service desk queue. Pass `to` when it opens
    a page and `onClick` when it opens a drawer. Show the number only; a
    person's name or the supplier goes on its own line under it. Counts use
    `countLabel` so one item reads "1 requisition", not "1 requisitions".
17. **Status icons have no tile.** A done item uses the check-circle icon in
    `--lm-success-fg`, an open one the exclamation-circle in
    `--lm-warning-fg`. Notification icons share one neutral tile, and only
    the icon colour changes with the kind.
18. **Motion** uses the tokens: `--lm-duration-fast` (140ms) for hover and
    colour, `--lm-duration-base` (200ms) for things that open or move,
    `--lm-duration-slow` (320ms) for large panels, all with
    `--lm-ease-standard`. Under reduced
    motion, transitions are instant and looping animations stop on their own.
19. **Breakpoints** are 480 (small phones), 575 (phones), 767 (small
    tablets; the sidebar becomes the mobile dock), 991 (tablets; the sidebar
    collapses) and 1199, written as `max-width: <n>px`. JS reads them from
    `@/shared/styles/breakpoints`. On phones a register table adds
    `tableStyles.stackOnPhone` and `stackOnPhone(columns)`, so each row shows
    as a card with every value under its column's label.
20. **Guided tours** (`src/features/onboarding`) point at controls by
    `data-tour="…"`, never by class names. `PageHeader` carries `page-header`
    and `page-actions` on every page; the sidebar, header buttons, dashboard,
    booking calendar and My bookings carry their own. Keep these attributes
    when you rework a page, and check its steps in `tracks.ts`. A step whose
    control is missing still shows, as a centred card, so a renamed anchor
    degrades rather than breaks. Wrap a component that takes no `data-*` prop
    in `<div className="tw:contents" data-tour="…">`; the tour measures its
    children. How to add a feature to the guide:
    `docs/get-started-guide.md`.

## Palette

| Token            | Light     | Dark      |
|------------------|-----------|-----------|
| `--lm-bg`        | `#f6f5f9` | `#15161b` |
| `--lm-surface`   | `#ffffff` | `#1d1f26` |
| `--lm-border`    | `#e4e1ec` | `#373a46` |
| `--lm-text`      | `#1a1723` | `#e3e4eb` |
| `--lm-primary`   | `#6d3fd6` | `#7053d2` |

Light surfaces are neutrals tinted slightly towards violet, so the accent sits
on its own ground. Dark mode is tuned for comfort rather than maximum contrast:
a graphite page instead of near-black, softened text (body text about 12:1, not
16:1, which avoids letters glowing on long sessions), almost-grey neutrals so
the violet accent is the only purple on screen, and clearly stepped elevations
(page → card → header/hover → popover) so fewer borders are needed. Status
colours are slightly less saturated in dark mode so badges do not glare, and their `-bg` fills are all one step
lighter than the card, with matching borders, so no tone sinks into it. Text on the primary is white in both themes. In
dark mode, buttons use `--lm-primary` and text/links use the lighter
`--lm-primary-fg`. Type is Inter (self-hosted variable font) in weights 400, 500
and 600; numbers that line up use `tabular-nums`.

## 5S pillars

The 5S audit colours its five pillars with chart hues, the same order everywhere (bars, the radar, sheet dots):
`--lm-5s-sort` (violet, `--lm-chart-1`), `--lm-5s-set` (blue, `chart-5`), `--lm-5s-shine` (teal, `chart-2`),
`--lm-5s-standardize` (amber, `chart-4`) and `--lm-5s-sustain` (rose, `chart-3`). They mark a pillar, never a state:
the band of a score uses the status tones (good success, needs work warning, poor danger). The printed sheet is
black on white and does not rely on them.

## Tabs and tags

Tabs and tags are styled once, app-wide, in
`src/shared/styles/controls.css`:

- **Tabs** use the support-ticket style everywhere: secondary text, violet
  (`--lm-primary-fg`) active label and 3px ink bar. Labels are icon + text,
  with an optional count: `<span className="lm-tab-label"><Icon />Documents (2)</span>`.
  Features may change the spacing around a tab bar, never its colours or weights.
- **Status** values use `<StatusBadge>`. A plain `<Tag color="…">` is mapped
  onto the same status tones (green → success, blue → info, cyan → reserved,
  orange/gold → warning, red → danger, purple → brand tint) so it reads the
  same in light and dark mode.

## Bench activity on the dashboard

Bench activity has a fixed colour language of its own (`benchActivityTone` in
`shared/status/statusTone.ts`). Here red means someone is using the bench right
now, the opposite of a free one, and blue means planned maintenance:

| Status      | Colour | Tone      |
| ----------- | ------ | --------- |
| Free        | green  | `success` |
| Active      | red    | `danger`  |
| Inactive    | yellow | `warning` |
| Maintaining | blue   | `info`    |
| Offline     | grey   | `neutral` |

Whether a bench is booked right now is a separate fact: it is shown as a cyan
"Booked" marker next to the status badge, never by the status colour.

## Seasons

The header carries 9 code-split themes organized into **4 Base Seasons**
(`Spring`, `Summer`, `Autumn`, `Winter`) and **5 Celebrations** (`New Year`,
`Tết Holiday`, `Mid-Autumn`, `Halloween`, `Christmas`) under `src/shared/season/`:

- `types.ts` & `calendar.ts`: layered scheduling where exact celebration windows
  (including 2025–2035 Lunar New Year and Mid-Autumn dates) overlay the natural
  base seasons, with priority resolution (`?season=` query param > user
  localStorage switcher > `VITE_SEASON` > calendar).
- `registry.ts` & `packs/<id>/`: each theme lives in its own self-contained
  folder with light- and dark-contrast-tuned animated vector scenes (`React.lazy`
  code-split so inactive artwork is never downloaded).
- `src/components/layout/header/`: modular header shell (`AppHeader`,
  `SeasonBadge`, `SeasonStage`, `SeasonSwitcher`).

A pack only decorates the header via `--lm-season-*` tokens switched by
`html[data-season]` in `src/shared/styles/tokens.css`: buttons, links and
status colours across the rest of the app never change with the season. The one
other thing that follows it is Mango in the chat assistant, who dresses for the
same season (`usePageSeason()`; outfits in `src/features/pixel-buddy/README.md`). All
animations use GPU-composited transforms and automatically pause when
`prefers-reduced-motion: reduce` is enabled or when paused in the header
switcher. Set `VITE_SEASON` (or `?season=`) to `spring`, `summer`, `autumn`,
`winter`, `new-year`, `tet`, `mid-autumn`, `halloween`, `christmas`, `auto`, or
`none` to override the calendar.

## Notifications

All user-facing feedback routes through `src/shared/notifications/` using the
`--lm-notif-*` and semantic status tokens in `tokens.css`:

| Pattern | Component / API | Use for |
|---|---|---|
| Toast | `notify.success / info / warning / error / loading` + `<ToastViewport>` | Short-lived operation feedback (create, update, delete, export, copy) |
| Inline alert | `<InlineAlert>` | Form errors, section data-load failures (with `onRetry`), contextual caveats |
| Confirmation dialog | `<ConfirmDialog>` (kit, required inside a kit `Dialog`) · `confirmAction(...)` / `Popconfirm` | Destructive or consequential actions requiring explicit confirmation |
| Persistent banner | `<SystemBanner>` (`NotificationBanner`, `OfflineNotification`) | System-wide announcements and connectivity / service interruptions |

Rules:
- Never call static `message.*`, `notification.*`, `Modal.confirm`, raw
  `<Alert>`, or `window.confirm` directly in feature modules.
- Auto-dismiss durations scale by severity (`success` 4s, `info` 5s, `warning`
  6.5s); `error` toasts stay visible until dismissed. Hovering or focusing a
  toast pauses its timer. Identical active toasts coalesce with a repeat badge.
- Normalize every API or network error through `normalizeApiError` /
  `getApiErrorMessage` so internal exceptions, stack traces, SQL errors, and raw
  JSON payloads are never exposed.

## Tailwind kit

Violet is the only brand accent in both themes. Kit controls and dialogs use the same neutral surfaces and violet action tokens as the shell. Keep status colors for feedback.

Use the Tailwind kit in `src/components/ui` for base components and Radix
dialogs. The shared controls in `src/components/ui/controls` compose these
with standalone React primitives from `@rc-component` for table layout,
form state, validation, pickers and searchable lists. Use
`@/components/tables/Table` for pinned tables. Control selectors use the
`lm-ui-` prefix and live in `src/shared/styles/controls.css`.

- ESLint rejects `antd`, `antd/*` and `@ant-design/*` imports in every file.
- Utilities use the `tw:` prefix. Preflight is off so the app controls its
  base styles. For example, use `tw:flex tw:gap-2` for a row with a gap.
- **Every value is a token.** `src/shared/styles/tailwind.css` maps all `--lm-*`
  tokens into Tailwind's theme and switches off Tailwind's own palette, type
  scale and shadows, so `tw:bg-slate-500` or `tw:text-base` produce nothing.
  Colours have shadcn names (`background`, `card`, `primary`, `muted`,
  `muted-foreground`, `destructive`, `border`, `input`, `ring`) plus the token
  name without `--lm-` (`surface-subtle`, `text-secondary`, `warning-bg`,
  `reserved-fg`, `chart-3`, `cat-bench`).
- **Sizes:** body text is `tw:text-md` (14px); `tw:text-sm` is 13px. Weights are
  `font-regular`, `font-medium`, `font-strong`. Controls use `tw:h-control-sm|md|lg`,
  icons `tw:size-icon-sm|md|lg`, table rows `tw:h-row-compact|default`.
  Spacing keeps Tailwind's numbers, which sit on the 4px grid (`tw:p-4` = 16px).
  Focus rings use `tw:focus-visible:shadow-focus`.
- **Long tables render virtually.** A table with more than 150 rows in view (an
  unpaged list) draws only the rows on screen and scrolls inside itself, with
  its header fixed. Give `scroll.y` to set its height (default 70% of the
  window, at most 640px) and widths to its columns; pass `virtual={false}` to
  keep a plain table, or `virtual` to force it on. Tables that expand rows or
  replace their body stay plain. The threshold is `VIRTUAL_ROWS` in
  `src/components/ui/controls/virtual.ts`.
- **Spreadsheet view.** `ExpandTableButton` (`src/components/tables`) adds an
  Expand button that opens a table in `SpreadsheetDialog`, a large popup laid out
  like Excel: lettered columns, numbered rows, gridlines, a sticky header and row
  gutter, an active cell moved with the arrow keys (Ctrl+arrow, Home, End, Page
  Up/Down), a name box and value bar, and column totals (sum, average, min, max)
  in the status bar. Its toolbar has full-text search over every column of the
  rows in the popup (Ctrl+F; matches are highlighted, rows without one are
  hidden, Enter and Shift+Enter step through them), sort by clicking a header, a
  funnel in each header that filters the column like Excel's AutoFilter (sort A
  to Z or Z to A, search the values, tick the ones to keep, Clear filter), Freeze
  first column, Wrap text, full screen and Copy rows, which copies the rows shown
  as tab-separated text that pastes into Excel. Columns resize by dragging their
  edge; double-click fits the content. Pass `pagination` to share the table's
  server paging; search and filters then cover the page in the popup, and a note
  says so. Without it the popup pages the rows itself. Row actions and
  thumbnails are left out. The body is drawn once per page or sort; search,
  filters and the active cell only change attributes on it, so typing stays
  smooth. It is on the inventory pages (rooms, stations, benches, equipment,
  licenses), Mapping, Monitoring, the session log, Requisitions, Receiving,
  Expenses, the expense ledger, Maintenance, the audit log, the service desk
  queue and Sensors & gateways.
- **Class merging:** always join classes with `cn()` from `@/shared/lib/utils`;
  it knows the token names, so a caller's `className` replaces the default cleanly.
- **Adding a shadcn component:** `npx shadcn@latest add <name>` reads
  `components.json`. Keep it on Radix, then check the classes: swap
  `text-sm` for `text-md` on body text, colours for tokens, and `h-9` for
  `h-control-md`.

| Kit component | Replaces | Notes |
|---|---|---|
| `Button` | antd `Button` | variants `default` (one per toolbar), `outline`, `secondary`, `ghost`, `destructive`, `link`; sizes `sm` 24, `default` 32, `lg` 40, `icon`, `icon-sm` |
| `Input` | antd `Input` | read-only and `aria-invalid` states built in |
| `Tooltip` | antd `Tooltip` | each `Tooltip` brings its own provider; 100ms delay |
| `Dialog` + `DialogHeader` / `DialogBody` / `DialogFooter` | antd `Modal` | widths `sm` 520, `default` 640, `lg` 820, `xl` 1080 |
| `ConfirmDialog` | `confirmAction` | async `onConfirm` keeps it busy until done |
| `FormDialog` | antd `Modal` + `Form` | shell only, for forms that use controlled fields |

The calendar link dialog (My bookings → Calendar,
`src/features/booking/scheduling/CalendarFeedModal.tsx`) shows the dialog and confirmation flows.
