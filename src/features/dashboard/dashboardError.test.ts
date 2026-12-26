import assert from 'node:assert/strict';
import test from 'node:test';
import { getDashboardErrorStatusCode, shouldReplaceDashboard, shouldShowDashboardInlineError } from './dashboardError.ts';

test('getDashboardErrorStatusCode returns numeric HTTP codes and null for RTK Query string statuses', () => {
  assert.equal(getDashboardErrorStatusCode({ status: 403 }), 403);
  assert.equal(getDashboardErrorStatusCode({ status: 502 }), 502);
  assert.equal(getDashboardErrorStatusCode({ status: 'FETCH_ERROR' }), null);
  assert.equal(getDashboardErrorStatusCode({ status: 'TIMEOUT_ERROR' }), null);
  assert.equal(getDashboardErrorStatusCode(undefined), null);
});

test('shouldShowDashboardInlineError surfaces network/timeout failures and non-404 4xx errors', () => {
  assert.equal(shouldShowDashboardInlineError(true, null), true);
  assert.equal(shouldShowDashboardInlineError(true, 403), true);
  assert.equal(shouldShowDashboardInlineError(true, 429), true);
  assert.equal(shouldShowDashboardInlineError(true, 404), false);
  assert.equal(shouldShowDashboardInlineError(true, 500), false);
  assert.equal(shouldShowDashboardInlineError(false, null), false);
});

test('a server error replaces the dashboard only when nothing has loaded', () => {
  assert.equal(shouldReplaceDashboard(500, false), true);
  assert.equal(shouldReplaceDashboard(500, true), false);
  assert.equal(shouldReplaceDashboard(403, false), false);
  assert.equal(shouldReplaceDashboard(null, false), false);
});

test('a failed refresh of a loaded dashboard is reported inline', () => {
  assert.equal(shouldShowDashboardInlineError(true, 500, true), true);
  assert.equal(shouldShowDashboardInlineError(true, 404, true), false);
});
