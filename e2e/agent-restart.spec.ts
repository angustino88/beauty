import { expect, test, type Page } from '@playwright/test';
import { MOCK_USER, setupAuthenticatedSession } from './support/mocks';

const choice = (value: string, label: string) => ({ value, label });
const operator = { id: 7, username: 'alex.chen', display_name: 'Alex Chen' };

const AGENT = {
  id: 55,
  agent_uid: '9b2f6a1e-0000-4000-8000-00000000c0de',
  equipment: { id: 201, name: 'PC-ADAS-01' },
  state: choice('active', 'Active'),
  health: choice('online', 'Online'),
  key_algorithm: choice('ed25519', 'Ed25519'),
  key_storage: choice('dpapi', 'Windows DPAPI'),
  fingerprint: 'SHA256:abc',
  agent_version: '1.8.0',
  last_seen_at: '2026-12-21T09:59:00Z',
  enrolled_at: '2026-12-01T08:00:00Z',
  created_at: '2026-12-01T08:00:00Z',
  updated_at: '2026-12-21T09:59:00Z',
};

function command(id: string, status: string, label: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    action: choice('restart', 'Restart'),
    status: choice(status, label),
    params: { delay_seconds: 30 },
    is_booking_override: false,
    reason: '',
    created_by: operator,
    cancelled_by: null,
    created_at: '2026-12-21T10:00:00Z',
    expires_at: '2026-12-21T10:05:00Z',
    dispatched_at: null,
    acked_at: null,
    completed_at: null,
    result_code: '',
    result_detail: '',
    ...extra,
  };
}

interface Write { path: string; body: unknown; key: string | null }

/** Agents API with one active agent. The first restart is refused by a booking; the override is accepted. */
async function mockAgents(page: Page, { manage = true }: { manage?: boolean } = {}) {
  const commands: ReturnType<typeof command>[] = [];
  const writes: Write[] = [];

  await page.route('**/api/agents**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/agents/, '');
    const method = request.method();
    if (method === 'POST') writes.push({ path, body: request.postDataJSON?.() ?? null, key: request.headers()['idempotency-key'] ?? null });

    if (method === 'GET' && path === '') return route.fulfill({ json: { data: [AGENT], meta: { pagination: { count: 1 } } } });
    if (method === 'GET' && path === '/55/commands') {
      if (!manage) return route.fulfill({ status: 403, json: { error: { code: 'forbidden', message: 'No.' } } });
      return route.fulfill({ json: { data: commands, meta: { pagination: { count: commands.length } } } });
    }
    if (method === 'POST' && path === '/55/commands') {
      const body = request.postDataJSON() as { is_booking_override?: boolean; reason?: string };
      if (!body.is_booking_override) {
        return route.fulfill({
          status: 409,
          json: {
            error: {
              code: 'booking_in_progress',
              message: 'Booking BK-0042 by Ana Lee is in progress.',
              details: [
                { field: 'booking_code', code: 'booking_in_progress', message: 'BK-0042' },
                { field: 'holder', code: 'booking_in_progress', message: 'Ana Lee' },
                { field: 'ends_at', code: 'booking_in_progress', message: '2026-12-21T12:00:00Z' },
              ],
            },
          },
        });
      }
      const created = command('c-1', 'queued', 'Queued', { is_booking_override: true, reason: body.reason ?? '' });
      commands.unshift(created);
      return route.fulfill({ status: 201, headers: { Location: '/api/agents/55/commands/c-1' }, json: { data: created } });
    }
    if (method === 'POST' && path === '/55/commands/c-1/actions/cancel') {
      commands[0] = { ...commands[0], status: choice('cancelled', 'Cancelled'), cancelled_by: operator, completed_at: '2026-12-21T10:01:00Z' };
      return route.fulfill({ json: { data: commands[0] } });
    }
    return route.fulfill({ json: { data: [], meta: { pagination: { count: 0 } } } });
  });
  return writes;
}

async function openAgentDialog(page: Page) {
  await page.goto('/lab-equipment/computing');
  await page.getByRole('button', { name: 'Agent: Online' }).first().click();
  return page.getByRole('dialog').filter({ hasText: 'Last heartbeat' });
}

const managerPermissions = [...MOCK_USER.data.effective_permissions.labs.map((row) => row.value), 'agent.manage'];

test('operator restarts a computer during a booking with a reason, then cancels it', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const writes = await mockAgents(page);
  const dialog = await openAgentDialog(page);

  await dialog.getByRole('button', { name: 'Restart' }).click();
  const restart = page.getByRole('dialog').filter({ hasText: 'Warning before restart' });
  await restart.getByPlaceholder('Please save your work.').fill('Restarting for a driver update');
  await restart.getByRole('button', { name: 'Restart', exact: true }).click();

  // The server refused: the booking is named and the operator must opt in with a reason.
  await expect(restart.getByText('Someone is using this computer')).toBeVisible();
  await expect(restart.getByText(/Booking BK-0042 by Ana Lee is in progress until 21 Dec 2026/)).toBeVisible();
  await expect(restart.getByRole('button', { name: 'Restart', exact: true })).toBeDisabled();
  await restart.getByText('Restart anyway', { exact: true }).click();
  await restart.getByRole('button', { name: 'Restart anyway' }).click();
  await expect(restart.getByText('Say why the restart cannot wait.')).toBeVisible();
  await restart.getByPlaceholder(/frozen/).fill('Frozen, user asked');
  await restart.getByRole('button', { name: 'Restart anyway' }).click();

  await expect(page.getByText('Restart queued')).toBeVisible();
  const posts = writes.filter((row) => row.path === '/55/commands');
  expect(posts).toHaveLength(2);
  expect(posts[0].body).toEqual({ action: 'restart', params: { delay_seconds: 30, notify_message: 'Restarting for a driver update' }, ttl_seconds: 300 });
  expect(posts[1].body).toEqual({
    action: 'restart',
    params: { delay_seconds: 30, notify_message: 'Restarting for a driver update' },
    ttl_seconds: 300,
    is_booking_override: true,
    reason: 'Frozen, user asked',
  });
  // A different body is a different attempt, so it carries a new key.
  expect(posts[0].key).toMatch(/^[0-9a-f-]{36}$/);
  expect(posts[1].key).not.toEqual(posts[0].key);

  const restarts = dialog.getByRole('region', { name: 'Restarts' });
  await expect(restarts.getByText('Queued')).toBeVisible();
  await expect(restarts.getByText('during a booking')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'reload Restart' })).toBeDisabled();

  await restarts.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Cancel restart' }).click();
  await expect(restarts.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(restarts.getByText('cancelled by Alex Chen')).toBeVisible();
  await expect(restarts.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'reload Restart' })).toBeEnabled();
});

test('without agent.manage there is no restart and no command request', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: MOCK_USER.data.effective_permissions.labs.map((row) => row.value) });
  const requested: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/commands')) requested.push(request.url()); });
  await mockAgents(page, { manage: false });
  const dialog = await openAgentDialog(page);

  await expect(dialog.getByText('Agent ID')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Restart' })).toHaveCount(0);
  expect(requested).toEqual([]);
});
