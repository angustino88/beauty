---
paths:
  - 'src/**/*.tsx'
  - 'src/**/*.css'
---
# UI

`docs/design-system.md` owns the visual rules. Read the section for what you are building before you write it. The ones
that are easy to break:

- **Tokens only.** Colours, text sizes, weights, radii and control sizes come from the `--lm-*` tokens. Tailwind
  classes take the `tw:` prefix, and Tailwind's own palette and type scale are off: `tw:bg-slate-500` and
  `tw:text-base` produce nothing. Never check the theme in a component.
- **Use what exists.** The kit in `@/components/ui` and `@/components/ui/controls`, `Table` from
  `@/components/tables/Table`, `PageHeader`, `StatusBadge`, `TableEmpty`, `TableSkeleton`, `DocKey`. Join classes with
  `cn()` from `@/shared/lib/utils`.
- **Icons** come from `@/shared/icons`; navigation and page icons may use Lucide directly.
- **Feedback** uses `notify`, `InlineAlert` and `confirmAction` from `@/shared/notifications`, and `ConfirmDialog` from
  `@/components/ui/confirm-dialog` (required inside a kit `Dialog`). Never `window.confirm` or `alert`.
- **Dates** use `src/shared/utils/formatDate.ts` (`DD MMM YYYY, HH:mm`), never `toLocaleString()` or
  `toLocaleDateString()`.
- **Wording** is sentence case and plain. Counts use `countLabel`.
- **Every state.** A view that loads data handles loading, empty, filtered to nothing, error with retry, and no
  permission.
- **Accessibility.** Everything works from the keyboard with a visible focus ring, and icon-only buttons have an
  accessible name.

A new page is a `lazy()` import in `src/app/routes.tsx`, wrapped in `PermissionRoute` with the permission it needs, and an entry in
`src/components/layout/navigation.ts`. Keep logic that can be tested out of components, in a `.ts` file beside them.
