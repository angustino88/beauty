# Frontend deployment

The frontend is a static Vite build served by nginx. nginx also proxies the API on the same origin, so the
browser never makes cross-origin calls and no CORS setup is needed.

## 1. Modes

| `VITE_API_MODE` | Deployment | nginx proxies | to |
|---|---|---|---|
| `direct` (default) | one backend | `/api/`, `/ws/`, `/media/` | `BACKEND_UPSTREAM` (the backend) |
| `router` | several workspace backends | `/routing/`, `/t/` | `ROUTER_UPSTREAM` (the LabMango Router's nginx) |

Leave `VITE_API_URL` and `VITE_ROUTER_URL` empty to use the page's own origin (recommended). Set them only
when the frontend must call another origin directly; that origin then has to allow the frontend in its CORS
settings.

In router mode the app signs in with Microsoft, calls `POST /routing/resolve/user` with the ID token, and then
sends every request to `/t/<prefix_key>/...`; the Router's nginx forwards it to the user's backend. See the
Router's `docs/deployment.md` for the Router side.

A user who belongs to several workspaces gets `409 ambiguous_route`. If the Router allows it
(`ROUTING_USER_BACKEND_CHOICE=true`), the app then calls `POST /routing/resolve/user/choices`, shows a
"Select a workspace" screen on the sign-in page, and the account menu offers "Switch workspace". The screen
lists each workspace with its status (online with latency, or offline) from `GET /t/<prefix>/health/ready` through
the Router, sent without credentials; the workspace chosen last is listed first and preselected. Offline
workspaces stay selectable, since the check can be wrong. Otherwise the user sees "Your account is assigned to
more than one workspace".

## 2. Files

| Path | Purpose |
|---|---|
| `Dockerfile` | production image: `npm run build:app` with the `VITE_*` build arguments, then `nginx:1.27.3-alpine` |
| `docker-compose.dev.yml` | nginx serving the local `./build`, ports 30002 (HTTP) and 3002 (HTTPS) |
| `docker-compose.prod.yml` | the production image, ports 80 (redirect) and 443 |
| `deploy/nginx/dev.conf.template`, `prod.conf.template` | server blocks; rendered at start-up by the nginx image (envsubst) |
| `deploy/nginx/api-direct.inc.template`, `api-router.inc.template` | API proxy of each mode; `API_MODE` selects one |
| `deploy/nginx/spa.inc` | static files: hashed `/assets/` cached for a year, `index.html` and client routes never cached |
| `deploy/nginx/proxy.inc`, `security-headers.inc` | proxy settings (WebSockets included) and security headers |
| `deploy/gen-dev-cert.sh` | self-signed certificate for development |

## 3. Settings (`.env`)

| Variable | Used by | Meaning |
|---|---|---|
| `VITE_API_MODE` | build and nginx | `direct` or `router` |
| `VITE_API_URL`, `VITE_ROUTER_URL` | build | empty = same origin |
| `VITE_COMPANY_NAME`, `VITE_COMPANY_EMAIL_DOMAIN` | build | company shown in the app and on printed labels (default Bosch), and the domain that completes usernames into email addresses |
| `VITE_CLIENT_ID`, `VITE_TENANT_ID`, `VITE_REDIRECT_URI`, `VITE_APP_URL` | build | Microsoft Entra (MSAL); the redirect URI must be registered for the public URL |
| `BACKEND_UPSTREAM` | nginx | backend URL for direct mode, e.g. `https://host.docker.internal:8443` |
| `ROUTER_UPSTREAM` | nginx | Router nginx URL for router mode, e.g. `https://router.example.com`; on the same server `https://host.docker.internal:9443` (the Router's `ROUTER_HTTPS_PORT`; it cannot also use 443) |
| `UPSTREAM_SSL_NAME` | nginx | host name expected in the upstream's certificate (always checked for an https upstream), e.g. `router.example.com`; required in production (development default: the host of the upstream URL) |
| `UPSTREAM_SSL_CA` | nginx | CA bundle for that check (default: the system CAs); an internal CA goes in `$SSL_DIR`, then `/etc/nginx/ssl/<file>` |
| `SERVER_NAME` | nginx | public host name, e.g. `labmango.com` |
| `SSL_DIR`, `SSL_CERT_NAME` | nginx | certificate `$SSL_DIR/$SSL_CERT_NAME.crt` and `.key` (default `./ssl_certificates/labmango.*`) |
| `DEV_PROXY_TARGET` | `npm run dev` | where the Vite dev server proxies the API paths |
| `VITE_SENTRY_DSN`, `VITE_SENTRY_ENVIRONMENT`, `VITE_SENTRY_RELEASE` | build | error tracking with the company GlitchTip: DSN of its *frontend* project (empty = off), environment (default `production`), release |
| `VITE_WS_URL_CHATBOT` | build | chat assistant, up to `/ws`, e.g. `wss://chat.example.com/ws`; empty = no assistant |
| `CHATBOT_ORIGIN` | nginx | the assistant's `https://` origin, e.g. `https://chat.example.com`, added to the CSP `connect-src` for the Assistant documents and Assistant usage pages. The assistant must also list this site in its own `CORS_ALLOWED_ORIGINS` |
| `ERROR_TRACKING_ORIGIN` | nginx | GlitchTip origin, e.g. `https://glitchtip.example.com`, added to the CSP `connect-src`; set it with `VITE_SENTRY_DSN`, or the browser blocks the reports |

`VITE_*` values are compiled into the bundle: rebuild after changing them. The nginx values apply on restart.
Error tracking sends no user identity, cookies, headers, bodies, console output or session replay
(`src/shared/lib/errorTracking.ts`); GlitchTip itself is set up from lab-mango `scripts/deploy/glitchtip/`.

## 4. Development

```bash
cp .env.example .env              # fill in VITE_CLIENT_ID, VITE_TENANT_ID, the upstreams
./deploy/gen-dev-cert.sh          # once: ssl_certificates/labmango.crt and .key
npm run build:app                 # writes ./build with the VITE_* values of .env
docker compose -f docker-compose.dev.yml up -d
```

http://localhost:30002 and https://localhost:3002. After a code change run `npm run build:app` again; nginx
serves the new files at once. For hot reload use `npm run dev` (port 3000) with `DEV_PROXY_TARGET`.

## 5. Production

```bash
cp .env.example .env              # VITE_*, SERVER_NAME, BACKEND_UPSTREAM or ROUTER_UPSTREAM
# certificate: $SSL_DIR/$SSL_CERT_NAME.crt and .key
docker compose -f docker-compose.prod.yml up -d --build
```

Port 80 answers `/healthz` and redirects everything else to HTTPS. The container health check calls `/healthz`.
The proxy hop to the backend or Router always checks the upstream certificate: it must
chain to `UPSTREAM_SSL_CA` and name `UPSTREAM_SSL_NAME`. `docker-compose.prod.yml` refuses to start without
`UPSTREAM_SSL_NAME` (the host name in the upstream's certificate; a certificate never names
`host.docker.internal`), and a self-signed or internal-CA certificate also needs `UPSTREAM_SSL_CA`.

When the check fails, the API answers `502` and the nginx log says `upstream SSL certificate verify error`: fix
`UPSTREAM_SSL_NAME` or `UPSTREAM_SSL_CA`.

**Router on the same server.** The Router's nginx cannot also publish 80/443: set `ROUTER_HTTPS_PORT=9443`
(and `ROUTER_HTTP_PORT=9080`) in the Router's `.env`, keep `ROUTER_UPSTREAM=https://host.docker.internal:9443`
here (the default), and set `UPSTREAM_SSL_NAME` to the host name in the Router's certificate.

## 6. Checks

| Request | Expected |
|---|---|
| `GET /` and any client route | `200`, `index.html`, `Cache-Control: no-store, ...` |
| `GET /assets/<hash>.js` | `200`, `Cache-Control: public, max-age=31536000, immutable` |
| `GET /static/...` | `404` |
| direct: `GET /api/csrf-token` | answered by the backend |
| router: `POST /routing/resolve/user` | answered by the Router: `{"data": {"backend_id", "name", "prefix"}}` |

## 7. Single mode (one backend, no Router): full setup

The backend's own setup, with its configuration and deployment, is described in `scripts/deploy/README.md` of the
backend repository. The frontend part:

```bash
cp .env.example .env
# VITE_API_MODE=direct, VITE_API_URL= (empty), VITE_ROUTER_URL= (empty)
# VITE_CLIENT_ID / VITE_TENANT_ID     = the backend's AAD_AUDIENCE / AAD_TENANT_ID
# VITE_REDIRECT_URI=https://labmango.example.com/about   (registered in Entra)
# VITE_APP_URL=https://labmango.example.com/
# BACKEND_UPSTREAM=https://host.docker.internal:8443     (backend nginx; same server)
# UPSTREAM_SSL_NAME=<host name in the backend's certificate>, UPSTREAM_SSL_CA if it is self-signed (section 5)
# SERVER_NAME=labmango.example.com, SSL_DIR / SSL_CERT_NAME = the public certificate
docker compose -f docker-compose.prod.yml up -d --build
```

Values that must match on the backend:

| Frontend | Backend (`.django`) |
|---|---|
| `SERVER_NAME` | listed in `DJANGO_ALLOWED_HOSTS` (nginx forwards the browser's host name; otherwise `400`) |
| `https://` + `SERVER_NAME` | `DJANGO_CSRF_TRUSTED_ORIGINS` (otherwise sign-in answers `403`) |
| `VITE_CLIENT_ID`, `VITE_TENANT_ID` | `AAD_AUDIENCE`, `AAD_TENANT_ID` |
| `BACKEND_UPSTREAM` port | `NGINX_HTTPS_PORT` in `.backend`, with `COMPOSE_PROFILES` containing `nginx` |

In this mode the sign-in goes straight to the backend, there is no workspace screen, and the account menu
shows no workspace. The Django admin is not forwarded: open it on the backend nginx (`https://<backend>:8443/admin/`).
