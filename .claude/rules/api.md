---
paths:
  - 'src/**/api.ts'
  - 'src/**/*Api.ts'
  - 'src/**/api/**'
  - 'src/**/mapper.ts'
  - 'src/**/*Mapper.ts'
  - 'src/shared/lib/**'
  - 'src/shared/ws/**'
  - 'src/**/*WebSocket.ts'
---
# API and realtime

## Generated client
- `src/shared/api/generated/api.ts` is generated: never edit it by hand. Import its types instead of writing your own
  copy of a request or response shape.
- The contract is lab-mango's `openapi/openapi-full.json`. `openapi/` is ignored by git here, so point at a lab-mango
  checkout: `OPENAPI_SPEC=../lab-mango/openapi/openapi-full.json npm run api:generate`.
- Use a checkout that holds the backend version you are building for, then read the diff. Unrelated changes in it mean
  the client was behind: tell the user rather than mixing them in silently.

## Endpoints
- Add endpoints with `baseApi.injectEndpoints` in the feature's `api.ts`. `baseApi` (`src/shared/lib/api.ts`) handles
  the token, CSRF, the refresh after a 401 and the 30 s timeout, so do not call the browser's `fetch` for backend data (only the sign-in and token code does).
- Cache tags belong to the handwritten endpoints. A new tag type goes in `tagTypes` in `src/shared/lib/api.ts`; the
  helpers are in `src/shared/lib/api/tagHelpers.ts`. A mutation invalidates every list and detail it changes.
- Unwrap the response envelope (`data`, `meta.pagination`) in `transformResponse` or a mapper, not in components.
- Lists are paged by the server. Send search, filters and sort as query parameters; do not filter one page in the
  browser as if it were the whole list.
- Where the contract takes an `Idempotency-Key`, keep one key per attempt, so that a retry cannot write twice (example:
  `src/features/keys/idempotency.ts`). Where it takes `If-Match`, send the version you loaded and handle the conflict.

## Backend address
Build every backend URL with `getApiBaseUrl()`, `getWsBaseUrl()` and `joinUrl()` from `src/shared/lib/backendTarget.ts`.
In router mode the address is known only after sign-in, so read it per request and never store it in a module constant.
Do not add other reads of `VITE_API_URL` or `VITE_ROUTER_URL`.

## Errors
Turn API errors into text with `getApiErrorMessage` or `normalizeApiError` from `@/shared/notifications`. Never show a
raw payload or exception.
