---
paths:
  - 'src/**/*.test.ts'
  - 'e2e/**'
  - 'playwright*.config.ts'
---
# Tests

## Unit tests (`npm test`)
- They run on Node's own test runner (`node:test`, `node:assert/strict`) with type stripping: no Vite, no DOM, no JSX.
  Test pure `.ts` logic; there are no component tests.
- Node does not resolve `@/`. A test, and every module it loads at run time, imports by relative path with the
  extension (`./mapper.ts`). `import type` from `@/…` is fine, because it is erased.
- One file: `node --experimental-strip-types --test src/features/<feature>/<name>.test.ts`.
- Test behaviour that would break if the code were wrong. Fix a bug by first writing the test that fails.

## Browser tests (`e2e/`)
- They run against `vite preview`, so run `npm run build` first: an old build tests old code.
- The API is mocked. Extend the helpers in `e2e/support/` (`setupAuthenticatedSession` and the mocks) instead of adding
  routes in each spec, and keep the mocked responses in the shape of the generated types.
- Find elements by role and accessible name.
- If the pinned Playwright browser is missing (cloud containers), use the temporary config in `docs/dcim/HANDOFF.md`
  "How to check", and do not commit it. Run the 3D specs with `--workers 1`.
