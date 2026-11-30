# CI/CD

Two GitHub Actions workflows in `.github/workflows/`.

| Workflow | Runs on | Does |
|---|---|---|
| `ci.yml` | every pull request, every push to `main` | `npm ci` → lint → typecheck → unit tests → `npm run build:app`; builds the Docker image without pushing it |
| `cd.yml` | tag `v*.*.*`, or by hand (Actions → CD → Run workflow) | builds the production image with the environment's `VITE_*` values, pushes it to `ghcr.io/<owner>/labmango-frontend`, then deploys it over SSH and waits for `/healthz` |

```text
PR ──► CI (lint, typecheck, test, build, docker build) ──► merge to main ──► CI again
                                                                 │
                                      git tag v1.4.0 && push ────┴──► CD: image → ghcr.io → SSH → compose up → healthy?
```

## 1. Protect `main` (once)

Settings → Branches → Add rule for `main`:

- Require a pull request before merging
- Require status checks to pass: `Lint, typecheck, test, build` and `Docker image builds` (they appear in the
  list after CI has run once)
- Require branches to be up to date before merging

## 2. Create the `production` environment (once)

Settings → Environments → New environment → `production`. Optionally add **Required reviewers**, so every
deploy waits for a click, and limit **Deployment branches and tags** to `v*` tags.

**Variables** (not secrets: they are compiled into the public JavaScript bundle):

| Variable | Example |
|---|---|
| `VITE_API_MODE` | `direct` or `router` |
| `VITE_CLIENT_ID`, `VITE_TENANT_ID` | Entra app registration |
| `VITE_REDIRECT_URI` | `https://labmango.example.com/about` |
| `VITE_APP_URL` | `https://labmango.example.com/` |
| `VITE_API_URL`, `VITE_ROUTER_URL`, `VITE_WS_URL_CHATBOT`, `VITE_AGENT_URL` | leave unset for same origin |
| `PUBLIC_URL` | `https://labmango.example.com` (link shown on the deployment) |
| `DEPLOY_PATH` | folder on the server holding `docker-compose.prod.yml` and `.env` (default `$HOME/labmango-frontend`) |

**Secrets:**

| Secret | Value |
|---|---|
| `DEPLOY_HOST` | server host name or IP |
| `DEPLOY_PORT` | SSH port (optional, default 22) |
| `DEPLOY_USER` | a user in the `docker` group |
| `DEPLOY_SSH_KEY` | private key of a key pair made for CI only (see below) |
| `DEPLOY_HOST_FINGERPRINT` | the server's SSH host key fingerprint, so CI cannot be pointed at an impostor |

## 3. Prepare the server (once)

```bash
# on your machine: a key used only by CI
ssh-keygen -t ed25519 -N "" -C github-actions-deploy -f deploy_key
ssh-copy-id -i deploy_key.pub deploy@your-server     # then paste deploy_key into DEPLOY_SSH_KEY and delete it locally
ssh-keyscan -t ed25519 your-server | ssh-keygen -lf - # the SHA256:... part goes into DEPLOY_HOST_FINGERPRINT
```

On the server, in `DEPLOY_PATH`: `docker-compose.prod.yml`, the `.env` described in
[deployment.md](deployment.md) (nginx values: `SERVER_NAME`, `BACKEND_UPSTREAM` or `ROUTER_UPSTREAM`, and the
`VITE_*` names compose requires), and the certificates in `SSL_DIR`. CD does not copy these files; it only pulls
the new image and restarts the container.

If your server cannot be reached from GitHub (internal network), replace the `deploy` job with a
[self-hosted runner](https://docs.github.com/actions/hosting-your-own-runners) on that server that runs the same
`docker compose pull && up -d` commands without SSH.

## 4. Release

```bash
git checkout main && git pull
git tag v1.4.0
git push origin v1.4.0
```

The image is tagged `v1.4.0` and `production`. Manual runs from the Actions tab are tagged `sha-<commit>`.

## 5. Roll back

Re-deploy an earlier image on the server:

```bash
cd ~/labmango-frontend
FRONTEND_IMAGE=ghcr.io/<owner>/labmango-frontend FRONTEND_VERSION=v1.3.2 \
  docker compose -f docker-compose.prod.yml up -d --no-build nginx
```

## 6. Adding a staging environment

Create a `staging` GitHub environment with its own variables and secrets, add `staging` to the `environment`
options in `cd.yml`, and (if you want every merge on staging) add `push: branches: [main]` to its triggers with
`staging` as the default. Each environment gets its own image, because the `VITE_*` values differ.
