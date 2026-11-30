# CI

`.github/workflows/ci.yml` runs on every pull request and every push to `main` (and by hand from the Actions tab).
There is no deployment workflow yet.

| Job | Steps |
|---|---|
| `Lint, typecheck, test, build` | `npm ci` → `npm run lint` → `npm run typecheck` → `npm test` → `npm run build:app` (uploads `build/` as an artifact for 7 days) |
| `Docker image builds` | builds the production `Dockerfile` without pushing it, so a broken Dockerfile or nginx template fails the PR |

The build uses dummy MSAL values; they only prove the bundle compiles. `build:app` is used instead of `build`
because `build` regenerates the API client from `openapi/openapi-full.json`, which is not committed.

A newer push to the same pull request cancels the run still in progress.

## Require CI before merging (once)

Settings → Branches → Add branch protection rule for `main` (or Settings → Rules → Rulesets):

- Require a pull request before merging
- Require status checks to pass: `Lint, typecheck, test, build` and `Docker image builds` (they appear in the
  list after CI has run once)
- Require branches to be up to date before merging

## Run the same checks locally

```bash
npm ci && npm run lint && npm run typecheck && npm test && npm run build:app
```
