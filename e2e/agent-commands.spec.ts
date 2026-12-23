import { expect, test, type Locator, type Page } from '@playwright/test';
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

const ACTION_LABELS: Record<string, string> = {
  restart: 'Restart', shutdown: 'Shut down', collect_logs: 'Get agent log', list_processes: 'List processes', run_command: 'Run command',
};

function command(id: string, status: string, label: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    action: choice('restart', 'Restart'),
    result: null as unknown,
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

/**
 * Agents API with one active agent. A user-facing action without `is_booking_override` is refused by a
 * booking; anything else is accepted. `seed` starts the history with finished commands.
 */
async function mockAgents(page: Page, { manage = true, seed = [] as ReturnType<typeof command>[], failDetail = 0 } = {}) {
  const commands: ReturnType<typeof command>[] = [...seed];
  const writes: Write[] = [];
  let next = 1;

  await page.route('**/api/agents**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/agents/, '');
    const method = request.method();
    if (method === 'POST') writes.push({ path, body: request.postDataJSON?.() ?? null, key: request.headers()['idempotency-key'] ?? null });

    if (method === 'GET' && path === '') return route.fulfill({ json: { data: [AGENT], meta: { pagination: { count: 1 } } } });
    if (method === 'GET' && path === '/55/commands') {
      if (!manage) return route.fulfill({ status: 403, json: { error: { code: 'forbidden', message: 'No.' } } });
      // Like the server: the list never carries a result, only whether there is one.
      const rows = commands.map(({ result, ...row }) => ({ ...row, has_result: result !== null }));
      return route.fulfill({ json: { data: rows, meta: { pagination: { count: commands.length } } } });
    }
    if (method === 'POST' && path === '/55/commands') {
      const body = request.postDataJSON() as { action: string; params?: Record<string, unknown>; is_booking_override?: boolean; reason?: string };
      const userFacing = ['restart', 'shutdown', 'logoff', 'lock'].includes(body.action);
      if (userFacing && !body.is_booking_override) {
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
      const id = `c-${next++}`;
      const created = command(id, 'queued', 'Queued', {
        action: choice(body.action, ACTION_LABELS[body.action] ?? body.action),
        params: body.params ?? {},
        is_booking_override: Boolean(body.is_booking_override),
        reason: body.reason ?? '',
      });
      commands.unshift(created);
      return route.fulfill({ status: 201, headers: { Location: `/api/agents/55/commands/${id}` }, json: { data: created } });
    }
    const detail = /^\/55\/commands\/([^/]+)$/.exec(path);
    if (method === 'GET' && detail) {
      if (failDetail-- > 0) return route.fulfill({ status: 500, json: { error: { code: 'internal_error', message: 'Broken.' } } });
      return route.fulfill({ json: { data: { ...commands.find((row) => row.id === detail[1]), has_result: true } } });
    }
    const cancel = /^\/55\/commands\/([^/]+)\/actions\/cancel$/.exec(path);
    if (method === 'POST' && cancel) {
      const index = commands.findIndex((row) => row.id === cancel[1]);
      commands[index] = { ...commands[index], status: choice('cancelled', 'Cancelled'), cancelled_by: operator, completed_at: '2026-12-21T10:01:00Z' };
      return route.fulfill({ json: { data: commands[index] } });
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

/** Picks an action from the Remote actions panel of the agent dialog. */
async function choose(_page: Page, dialog: Locator, title: string) {
  await dialog.getByRole('region', { name: 'Remote actions' }).getByRole('button', { name: title, exact: true }).click();
}

const managerPermissions = [...MOCK_USER.data.effective_permissions.labs.map((row) => row.value), 'agent.manage'];

test('operator restarts a computer during a booking with a reason, then cancels it', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const writes = await mockAgents(page);
  const dialog = await openAgentDialog(page);

  await choose(page, dialog, 'Restart');
  const restart = page.getByRole('dialog').filter({ hasText: 'Restart: ' });
  await expect(restart.getByText('Warning before it happens')).toBeVisible();
  await restart.getByPlaceholder('Please save your work.').fill('Restarting for a driver update');
  await restart.getByRole('button', { name: 'Restart', exact: true }).click();

  // The server refused: the booking is named and the operator must opt in with a reason.
  await expect(restart.getByText('Someone is using this computer')).toBeVisible();
  await expect(restart.getByText(/Booking BK-0042 by Ana Lee is in progress until 21 Dec 2026/)).toBeVisible();
  await expect(restart.getByRole('button', { name: 'Restart', exact: true })).toBeDisabled();
  await restart.getByText('Restart anyway', { exact: true }).click();
  await restart.getByRole('button', { name: 'Restart anyway' }).click();
  await expect(restart.getByText('Say why this cannot wait.')).toBeVisible();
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

  // The running command is tracked step by step; no second command until it finishes.
  const remote = dialog.getByRole('region', { name: 'Remote actions' });
  const tracker = remote.getByRole('status', { name: 'Running command' });
  await expect(tracker.locator('[aria-current="step"]')).toHaveText('Queued');
  await expect(remote.getByRole('button', { name: 'Restart', exact: true })).toBeDisabled();
  await expect(remote.getByRole('button', { name: 'Command prompt', exact: true })).toBeDisabled();

  await tracker.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Cancel command' }).click();
  await expect(tracker).toHaveCount(0);
  const history = remote.getByRole('table');
  await expect(history.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(history.getByText('cancelled by Alex Chen')).toBeVisible();
  await expect(history.getByText('during a booking')).toBeVisible();
  await expect(remote.getByRole('button', { name: 'Restart', exact: true })).toBeEnabled();
});

test('shutdown always needs a reason, and the reason is sent with the override', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const writes = await mockAgents(page);
  const dialog = await openAgentDialog(page);

  await choose(page, dialog, 'Shut down');
  const shutdown = page.getByRole('dialog').filter({ hasText: 'Shut down: ' });
  await expect(shutdown.getByText(/Nobody can turn it back on remotely/)).toBeVisible();
  await shutdown.getByRole('button', { name: 'Shut down', exact: true }).click();
  await expect(shutdown.getByText('Say why the computer has to be shut down.')).toBeVisible();
  expect(writes).toHaveLength(0);

  await shutdown.getByPlaceholder('Lab closes for the holidays.').fill('Lab closes for the holidays');
  await shutdown.getByRole('button', { name: 'Shut down', exact: true }).click();
  await expect(shutdown.getByText('Someone is using this computer')).toBeVisible();
  // The reason already given is the override reason: no second reason field.
  await shutdown.getByText('Shut down anyway', { exact: true }).click();
  await expect(shutdown.getByPlaceholder(/frozen/)).toHaveCount(0);
  await shutdown.getByRole('button', { name: 'Shut down anyway' }).click();

  await expect(page.getByText('Shut down queued')).toBeVisible();
  const posts = writes.filter((row) => row.path === '/55/commands').map((row) => row.body);
  expect(posts).toEqual([
    { action: 'shutdown', params: { delay_seconds: 30 }, ttl_seconds: 300, reason: 'Lab closes for the holidays' },
    { action: 'shutdown', params: { delay_seconds: 30 }, ttl_seconds: 300, is_booking_override: true, reason: 'Lab closes for the holidays' },
  ]);
});

test('reading actions skip the booking check and their results open in a viewer', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const done = { status: choice('succeeded', 'Succeeded'), completed_at: '2026-12-21T09:50:00Z' };
  const writes = await mockAgents(page, {
    failDetail: 1,
    seed: [
      command('p-1', 'succeeded', 'Succeeded', {
        ...done,
        action: choice('list_processes', 'List processes'),
        params: {},
        result: {
          processes: [
            { pid: 4120, name: 'chrome.exe', user: 'LAB\\ana.lee', cpu_percent: 12.5, memory_mb: 512.3, started_at: '2026-12-21T08:00:00Z' },
            { pid: 880, name: 'svchost.exe', user: 'SYSTEM', cpu_percent: 0.4, memory_mb: 20.1, started_at: null },
            { pid: 2010, name: 'matlab.exe', user: 'LAB\\ana.lee', cpu_percent: 35, memory_mb: 2048, started_at: '2026-12-21T08:10:00Z' },
          ],
          is_truncated: false,
        },
      }),
      command('l-1', 'succeeded', 'Succeeded', {
        ...done,
        action: choice('collect_logs', 'Get agent log'),
        params: { lines: 500 },
        result: { lines: ['10:00 INFO heartbeat ok', '10:01 WARNING slow upload', '10:02 INFO heartbeat ok'], is_truncated: true },
      }),
    ],
  });
  const dialog = await openAgentDialog(page);
  const history = dialog.getByRole('region', { name: 'Remote actions' }).getByRole('table');

  await choose(page, dialog, 'Get agent log');
  const ask = page.getByRole('dialog').filter({ hasText: 'Get agent log: ' });
  await expect(ask.getByText('How much of the log')).toBeVisible();
  await ask.getByRole('button', { name: 'Get log', exact: true }).click();
  await expect(page.getByText('Get agent log queued')).toBeVisible();
  expect(writes.map((row) => row.body)).toEqual([{ action: 'collect_logs', params: { lines: 500 }, ttl_seconds: 300 }]);

  // The log viewer filters the lines and says the agent shortened it.
  await history.getByRole('button', { name: 'View result of Get agent log' }).click();
  const log = page.getByRole('dialog').filter({ hasText: 'Get agent log: ' });
  await expect(log.getByRole('alert')).toBeVisible(); // the result is fetched on open; the first try fails
  await log.getByRole('button', { name: 'Try again' }).click();
  await expect(log.getByText('3 of 3 lines')).toBeVisible();
  await expect(log.getByText(/shortened by the agent/)).toBeVisible();
  await log.getByPlaceholder('Filter lines').fill('warning');
  await expect(log.getByLabel('Agent log', { exact: true })).toHaveText('10:01 WARNING slow upload');
  await log.getByRole('button', { name: 'Close' }).click();

  await history.getByRole('button', { name: 'View result of List processes' }).click();
  const table = page.getByRole('dialog').filter({ hasText: 'List processes: ' });
  await expect(table.getByText('3 of 3 processes')).toBeVisible();
  await table.getByPlaceholder('Filter by name or user').fill('ana');
  await expect(table.getByText('2 of 3 processes')).toBeVisible();
  await expect(table.getByRole('cell', { name: 'svchost.exe' })).toHaveCount(0);
  await expect(table.getByRole('cell', { name: 'matlab.exe' })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('process-viewer.png') });
});

test('command prompt runs a command line with a reason and shows its output', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const done = { status: choice('succeeded', 'Succeeded'), completed_at: '2026-12-21T09:50:00Z' };
  const writes = await mockAgents(page, {
    seed: [
      command('r-1', 'succeeded', 'Succeeded', {
        ...done,
        action: choice('run_command', 'Run command'),
        params: { shell: 'cmd', command_line: 'net use Z: \\\\files\\lab', timeout_seconds: 60 },
        reason: 'Drive Z is missing',
        result_code: 'exit_code_2',
        result: { exit_code: 2, stdout: '', stderr: 'System error 53 has occurred.\r\nThe network path was not found.\r\n', duration_ms: 1840, is_truncated: false, is_timed_out: false },
      }),
    ],
  });
  const dialog = await openAgentDialog(page);

  // Earlier output: exit code, the command, and stderr on its own tab.
  const history = dialog.getByRole('region', { name: 'Remote actions' }).getByRole('table');
  await expect(history.getByText('net use Z:')).toBeVisible();
  await expect(history.getByText('exit code 2')).toBeVisible();
  await history.getByRole('button', { name: 'View result of Run command' }).click();
  const output = page.getByRole('dialog').filter({ hasText: 'Command output: ' });
  await expect(output.getByText('Exit code 2')).toBeVisible();
  await expect(output.getByLabel('Command line')).toHaveText('net use Z: \\\\files\\lab');
  await expect(output.locator('pre[aria-label="Output"]')).toHaveText('No output.');
  await output.getByRole('tab', { name: /Errors/ }).click();
  await expect(output.locator('pre[aria-label="Errors"]')).toContainText('The network path was not found.');
  await output.getByRole('button', { name: 'Close' }).click();

  await choose(page, dialog, 'Command prompt');
  const prompt = page.getByRole('dialog').filter({ hasText: 'Command prompt: ' });
  await expect(prompt.getByText('Runs as SYSTEM, with full rights on this computer')).toBeVisible();
  await prompt.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(prompt.getByText('Type the command to run.')).toBeVisible();
  await expect(prompt.getByText('Say why this command has to run.')).toBeVisible();
  expect(writes).toHaveLength(0);

  await prompt.getByRole('radio', { name: 'PowerShell' }).check();
  await prompt.getByLabel('Command', { exact: true }).fill('Get-NetAdapter\nGet-DnsClientServerAddress');
  await prompt.getByPlaceholder(/Network drive/).fill('Drive Z is missing');
  await prompt.getByRole('button', { name: 'Run', exact: true }).click();

  await expect(page.getByText('Command prompt queued')).toBeVisible();
  expect(writes.map((row) => row.body)).toEqual([
    {
      action: 'run_command',
      params: { shell: 'powershell', command_line: 'Get-NetAdapter\nGet-DnsClientServerAddress', timeout_seconds: 60 },
      ttl_seconds: 300,
      reason: 'Drive Z is missing',
    },
  ]);
  const tracker = dialog.getByRole('status', { name: 'Running command' });
  await expect(tracker.getByText('Get-NetAdapter …')).toBeVisible();
});

test('without agent.manage there are no commands and no command request', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: MOCK_USER.data.effective_permissions.labs.map((row) => row.value) });
  const requested: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/commands')) requested.push(request.url()); });
  await mockAgents(page, { manage: false });
  const dialog = await openAgentDialog(page);

  await expect(dialog.getByText('Agent ID')).toBeVisible();
  await expect(dialog.getByRole('region', { name: 'Remote actions' })).toHaveCount(0);
  expect(requested).toEqual([]);
});
