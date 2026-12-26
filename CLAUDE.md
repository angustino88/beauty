# LabMango frontend

React 19 and TypeScript single-page app for Lab Mango: lab spaces, equipment, bookings, procurement, service desk,
monitoring and a 3D dashboard. Vite, RTK Query, Tailwind 4 with Radix, three.js. The backend is a separate repository,
`angustino88/lab-mango` (Django); it owns the API contract, the permissions and the business rules.

## Commands
| Command | Use |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` | The checks CI runs (`.github/workflows/ci.yml`). Run all four before you hand work over |
| `npm run dev` | Dev server on port 3000. `.env.example` explains the settings; the README covers signing in as a stub user |
| `npm run build && npm run check:budget` | Bundle size limits. CI does not run this; do it after adding a dependency or an import that loads at startup |
| `npm run build && npx playwright test e2e/<file>.spec.ts --trace off` | Browser tests against the built app with a mocked API. CI runs them all, in four parts; run the specs for the screens you changed before you push |
| `npm run api:generate` | Regenerate the API client (`.claude/rules/api.md`) |

`npm run lint:fast` (oxlint) is not a CI check and reports a few errors in existing code.

## Layout
- `src/app`: routes (every page is lazy-loaded) and the store.
- `src/features/<feature>`: pages, components, hooks, API endpoints, and pure logic in plain `.ts` files with tests
  beside them.
- `src/components`: app shell (`layout`), route guards (`routing`), tables, and the UI kit (`ui`).
- `src/shared`: API base, WebSocket, notifications, status tones, formatting, design tokens. Look here before writing
  a helper.
- `@/` is `src/`.

## Rules for every change
- **The backend is the source of truth.** Do not invent fields, enum values, limits or approval rules in the browser.
  If the API does not send what a screen needs, leave that part out and say which backend change is needed.
- **Access control goes by permission code**, never by role or group name: `useCan()` or
  `usePermission('area.action')` for actions, `<PermissionRoute permission="…">` for pages, `requires` in
  `src/components/layout/navigation.ts` for menu entries. The codes in `src/features/auth/permissions.ts` mirror the
  backend's. The server decides, so every action still handles a 403.
- **Secrets.** Every `VITE_*` value ships to the browser, so none may hold a secret. Access tokens stay in memory, never
  in `localStorage`. Do not commit `.env` files.
- **Dependencies.** ESLint rejects `antd`, `@ant-design/*`, `antd-style`, `axios`, `zustand` and `redux-persist`; its
  message names what to use instead. Ask before adding any other package.
- **Style.** There is no formatter, and quote style differs between files: match the file you are in and do not
  reformat lines you are not changing.
- **Get Started guide.** Keep `data-tour` attributes when you rework a screen. For a new page or workflow, follow
  `docs/get-started-guide.md`.

## Reporting
Say which checks passed, failed or were not run, with the command. For a visual change, look at the screen in light and
dark mode and at phone width before calling it done, or say that you did not.

## Where to read more
| Topic | Document |
|---|---|
| Colours, type, spacing, components, wording, notifications | `docs/design-system.md` |
| Direct and router mode, nginx, Docker | `docs/deployment.md` |
| 3D rooms and racks | `docs/dcim/HANDOFF.md`, `docs/dcim-api-requests.md` |
| Key management | `docs/key-management.md` |
| Screenshots in the docs | `docs/screenshots/README.md` |
