# LabMango Frontend v2

## Project Purpose

LabMango Frontend v2 is the current frontend for lab operations, built to replace the legacy UI stack with a faster build system, cleaner data flow, and stronger maintainability while preserving business behavior.


## Technology Stack

- React 19 + TypeScript
- Vite 8
- Redux Toolkit + RTK Query
- Ant Design 6
- MSAL v5 (`@azure/msal-browser`, `@azure/msal-react`)
- Three.js (`@react-three/fiber`, `@react-three/drei`) for 3D dashboard surfaces

## Prerequisites

- Node.js 20.x
- npm 10.x or newer
- Git

## Quick Start

```bash
git clone <repository-url>
cd labmango-frontend
npm install
npm run dev
```

Default development URL:

- `http://localhost:3000`

## Local Testing with Several Users (Stub Personas)

Sign in as ready-made test users without Microsoft, and as several of them at once in one browser, to test
booking, request approval, shared editing and other multi-user flows. Development only: the stub sign-in is
compiled out of production builds and is shown only under `npm run dev` with `VITE_STUB_ENTRA_URL` set.

### Fast: one command from the backend

With this repository checked out next to the backend (`lab-mango/` and `beauty/` in the same folder), PostgreSQL
and Redis running, and `npm install` done here, run from the **backend** folder:

```bash
uv run python -m tools.stubs dev up
```

It writes the settings below into this repository's `.env.local`, starts the stub sign-in server, the backend and
`npm run dev`, and prints one URL per user. Ctrl+C stops everything. Options and details: the backend's
`tools/stubs/README.md`. If this repository is elsewhere, add `--frontend PATH`.

### Manual

1. Put these in `.env.local` (git-ignored; Vite reads it at startup only, so restart `npm run dev` after a change).
   `VITE_API_URL` stays empty so `/api` goes through the Vite proxy and each `<user>.localhost` tab keeps its cookies:

   ```bash
   VITE_API_URL=                         # empty: /api goes through the Vite proxy
   VITE_ROUTER_URL=
   DEV_PROXY_TARGET=http://127.0.0.1:8000
   VITE_STUB_ENTRA_URL=http://127.0.0.1:8765
   ```

2. In the backend, once: `uv run python -m tools.stubs entra init` and paste the printed block into its `.env`.
   Make sure its `CSRF_TRUSTED_ORIGINS` (if set) includes `http://*.localhost:3000`.
3. Start, each in its own terminal:

   ```bash
   # backend folder
   uv run python -m tools.stubs entra serve --browser-login
   uv run python manage.py runserver
   uv run python -m tools.stubs scenario setup   # once the backend is up: creates the test users and lab
   ```

   ```bash
   # this folder
   npm run dev
   ```

### Signing in as several users

Two tabs on `localhost:3000` are always the same user, because the sign-in cookie belongs to the host name. Open
each user on their own host name instead (`*.localhost` always points to your own computer), then click the
highlighted button under **Developer sign-in**:

| URL | User | Use for |
|---|---|---|
| `http://alice.localhost:3000` | Alice (member) | books benches |
| `http://carol.localhost:3000` | Carol (coordinator) | manages bookings, approvals |
| `http://olivia.localhost:3000` | Olivia (owner) | drafts a requisition, shares it, requests approval |
| `http://eddie.localhost:3000` | Eddie (editor) | edits the shared sheet |
| `http://ella.localhost:3000` | Ella (editor) | third person editing at once |
| `http://paul.localhost:3000` | Paul (admin) | approves |
| `http://priya.localhost:3000` | Priya (admin) | second approver, sees Paul's decision |
| `http://sam.localhost:3000` | Sam (storekeeper) | receives goods |
| `http://fiona.localhost:3000` | Fiona (finance) | expenses and finance reports |
| `http://nora.localhost:3000` | Nora (no role) | should be refused (403) |

Typical flows: **booking** alice + carol; **approval** olivia → paul (+ priya); **shared edit** olivia + eddie +
ella. An approver may not be the owner, an editor or the requester, so approve as paul or priya. To make
requisitions require approval, start the backend with `PROCUREMENT_APPROVAL_REQUIRED=True` (or
`dev up --approval-required`). Separate browser profiles or a private window work too.

### Troubleshooting

| Symptom | Cause and fix |
|---|---|
| No **Developer sign-in** on the sign-in page | Not running `npm run dev`, `VITE_STUB_ENTRA_URL` empty or not a loopback URL, or the stub server is not running with `--browser-login`. Restart `npm run dev` after editing `.env.local`. |
| "Stub issuer answered 404" | The stub server runs without `--browser-login`. |
| **Sign-in failed: You do not have permission to perform this action** | The backend refused the CSRF check (403), not the user. Either `VITE_API_URL` points at the backend directly (empty it so the Vite proxy is used), or the backend's `CSRF_TRUSTED_ORIGINS` lacks `http://*.localhost:3000`. DevTools → Network → `aad-login` shows the real reason. |
| "The Microsoft token is invalid or has expired" | The test users are not seeded (`scenario setup`), the backend `.env` lacks the stub block, or the stub server was restarted after `entra rotate` without restarting the backend. |
| Signing in as one user signs out another | Both tabs use the same host name; use `<user>.localhost:3000`. |
| Port 3000 is taken and Vite picks another port | Stop the other process: the backend trusts port 3000 only. |

## Environment Configuration

This project uses Vite runtime variables (`VITE_*`), not `REACT_APP_*`.

Minimum variables:

- `VITE_API_URL`
- `VITE_CLIENT_ID`
- `VITE_TENANT_ID`
- `VITE_REDIRECT_URI`
- `VITE_APP_URL`
- `VITE_WS_URL_CHATBOT`

Production: `VITE_AGENT_URL`, the public Nginx or Router address lab computers enroll at (never the
application server). The agent setup dialog puts it in the enroll command; without it the command shows
`<server-url>` and a warning. Development uses `VITE_API_URL` (the backend directly).

For exact values per environment, use secure internal channels and contact the team lead.

### Direct backend or Router (`VITE_API_MODE`)

The frontend works with one backend directly or with several workspace backends behind the
[LabMango Router](https://github.com/angustino88/router). Copy `.env.example` for the full list.

| `VITE_API_MODE` | Use when | Requests go to |
|---|---|---|
| `direct` (default) | one backend | `/api/...` on the frontend origin, proxied to the backend |
| `router` | several workspace backends | `/t/<prefix_key>/api/...` on the frontend origin, proxied to the Router |

In router mode the sign-in flow is: Microsoft sign-in (MSAL) → `POST /routing/resolve/user` with the ID token →
`{"data": {"backend_id", "name", "prefix"}}` → sign-in, the API, WebSockets and token refresh use that prefix. The
chosen backend is kept in localStorage (`labmango.routedBackend`) until sign-out. A user in several workspaces
picks one on a "Select a workspace" screen when the Router offers the list (`POST /routing/resolve/user/choices`,
after a `409`); each workspace's status and latency come from its `/t/<prefix>/healthz`, and the last choice is
remembered in `labmango.preferredBackend` to preselect it. All backend URLs are built by
`src/shared/lib/backendTarget.ts`; do not read `VITE_API_URL` anywhere else.

### Docker

nginx serves the build and proxies the API on the same origin; `docker-compose.dev.yml` (ports 30002/3002) and
`docker-compose.prod.yml` (80/443). Details: [docs/deployment.md](docs/deployment.md).

## Available Scripts

- `npm run dev` — start local development server
- `npm run build` — regenerate the API client, then production build to `build/`
- `npm run build:app` — production build to `build/` (used by Docker)
- `npm run preview` — preview built assets
- `npm run lint` — run ESLint
- `npm test` — run Node.js TypeScript unit tests
- `npm run typecheck` — check TypeScript without building assets

## Generate API Client

The current code-generation contract is `openapi/openapi-full.json`. The split `openapi/openapi.yml` is incomplete (some referenced domain files are absent), so do not use it for generation until its references have been restored and validated. To use another complete contract, set `OPENAPI_SPEC` before the command. Then run:

```bash
npm ci
npm run api:generate
```

To use another contract path, set `OPENAPI_SPEC` before the command. PowerShell example:

```powershell
$env:OPENAPI_SPEC = "docs/api/openapi.yaml"
npm run api:generate
```

The generated RTK Query endpoints and hooks are written to `src/shared/api/generated/api.ts`. They inject into the existing `baseApi`, so requests use the frontend's authentication, token refresh, and cache infrastructure. Keep generated code separate from handwritten API code and do not edit it manually. Cache tags remain managed by handwritten feature endpoints; add endpoint-specific tag behavior when migrating a feature.

The equipment collection response includes pagination metadata, but the current contract does not declare request parameters for `page` or `page_size`. The inventory currently paginates only the returned rows; confirm backend request support and update the contract before switching to server-side pagination.

The code generator reads the local contract by default. To generate from another contract, set `OPENAPI_SPEC` before running the command.

## Access Control

The backend decides who may do what and sends the signed-in user's permissions in `GET /api/users/me` →
`effective_permissions.labs` (`{ value, label }` items, for example `bench_booking.approve`). The full list and
which role holds each one is Lab Mango's `docs/architecture/access-matrix.md`; the codes are mirrored in
`src/features/auth/permissions.ts`.

- Gate actions with `useCan()` / `usePermission('area.action')`, pages with `<PermissionRoute permission="...">`,
  and navigation sections with `requires`.
- Never check a role (`admin`, `coord`, `user`) or a group name: roles are shown for information only
  (`state.me.roles`). Changing who may do something is a backend change; the UI follows automatically.
- The server stays authoritative: every action still handles 403.

## Repository Structure

Top-level structure:

```text
labmango-frontend/
├── public/
├── src/
│   ├── app/
│   ├── components/
│   ├── features/
│   └── shared/
├── docs/
├── package.json
├── vite.config.ts
└── tsconfig*.json
```

Primary source folders:

- `src/app`: app bootstrap, routing, store wiring
- `src/features`: feature modules (domain-focused)
- `src/components`: shared UI building blocks
- `src/shared`: cross-feature libraries, hooks, API base, utilities
