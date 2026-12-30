import { expect, test, type Page } from '@playwright/test';
import { MOCK_USER, setupAuthenticatedSession } from './support/mocks';

const choice = (value: string, label: string) => ({ value, label });
const operator = { id: 7, username: 'alex.chen', display_name: 'Alex Chen' };
const equipment = { id: 201, name: 'PC-ADAS-01' };
const managerPermissions = [...MOCK_USER.data.effective_permissions.labs.map((row) => row.value), 'agent.manage'];

const AGENT = {
  id: 55,
  agent_uid: '9b2f6a1e-0000-4000-8000-00000000c0de',
  equipment,
  state: choice('active', 'Active'),
  health: choice('online', 'Online'),
  key_algorithm: choice('ed25519', 'Ed25519'),
  key_storage: choice('dpapi', 'Windows DPAPI'),
  fingerprint: 'SHA256:abc',
  agent_version: '2.8.0',
  last_seen_at: new Date().toISOString(),
  enrolled_at: '2026-12-01T08:00:00Z',
  created_at: '2026-12-01T08:00:00Z',
  updated_at: '2026-12-21T09:59:00Z',
};

const installed = (name: string, version: string, extra: Record<string, unknown> = {}) => ({
  package_id: null, name, title: '', version, latest_version: null, has_update: false, is_protected: false, ...extra,
});

const version = (value: string, extra: Record<string, unknown> = {}) => ({
  version: value, published_at: '2026-11-20T00:00:00Z', is_prerelease: false, is_installable: true, ...extra,
});

const PACKAGES = [
  { id: 1, name: '7zip', title: '7-Zip', summary: 'File archiver.', latest_version: '24.8.0', versions: [version('24.8.0'), version('23.1.0'), version('22.1.0')] },
  { id: 2, name: 'git', title: 'Git', summary: 'Version control.', latest_version: '2.47.1', versions: [version('2.48.0-rc1', { is_prerelease: true }), version('2.47.1'), version('2.40.0', { is_installable: false })] },
];

function job(id: string, action: string, status: ReturnType<typeof choice>, extra: Record<string, unknown> = {}) {
  return {
    id,
    action: choice(action, action === 'install_software' ? 'Install software' : 'Remove software'),
    result: null as unknown,
    status,
    params: { package_name: 'git', version: '2.47.1' } as Record<string, unknown>,
    is_booking_override: false,
    reason: '',
    created_by: operator,
    cancelled_by: null,
    created_at: '2026-12-21T10:00:00Z',
    expires_at: '2026-12-21T10:05:00Z',
    dispatched_at: null as string | null,
    acked_at: null as string | null,
    completed_at: null as string | null,
    result_code: '',
    result_detail: '',
    agent_id: 55,
    equipment,
    ...extra,
  };
}

const DONE = { dispatched_at: '2026-12-21T10:00:10Z', acked_at: '2026-12-21T10:00:11Z', completed_at: '2026-12-21T10:02:00Z' };

/** The agent, software and job endpoints of one active agent. `overview` replaces parts of the installed list answer. */
async function mockSoftware(page: Page, { overview = {} as Record<string, unknown>, booked = false, seed = [] as ReturnType<typeof job>[] } = {}) {
  const jobs = [...seed];
  const writes: { body: unknown; key: string | null }[] = [];
  const listRequests: string[] = [];
  const software = {
    reported_at: new Date().toISOString(),
    chocolatey_version: '2.5.1',
    not_ready_reason: null,
    packages: [
      installed('7zip', '23.1.0', { package_id: 1, title: '7-Zip', latest_version: '24.8.0', has_update: true }),
      installed('chocolatey', '2.5.1', { is_protected: true }),
      installed('local-driver', '1.0.0'),
    ],
    catalog: { is_configured: true, synced_at: '2026-12-21T09:00:00Z', error_code: '' },
    ...overview,
  };
  const listed = (rows: typeof jobs) => rows.map(({ result, ...row }) => ({ ...row, has_result: result !== null }));
  const paged = (rows: unknown[]) => ({ data: rows, meta: { pagination: { count: rows.length, next: null } } });

  await page.route('**/api/agents**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/agents/, '');
    if (path === '') return route.fulfill({ json: paged([AGENT]) });
    if (path === '/55/software') return route.fulfill({ json: { data: software } });
    if (path === '/55/commands' && request.method() === 'GET') return route.fulfill({ json: paged(listed(jobs)) });
    if (path === '/55/commands') {
      const body = request.postDataJSON() as { action: string; params: Record<string, unknown>; is_booking_override?: boolean; reason?: string };
      writes.push({ body, key: request.headers()['idempotency-key'] ?? null });
      if (booked && !body.is_booking_override) {
        return route.fulfill({
          status: 409,
          json: { error: { code: 'booking_in_progress', message: 'Booked.', details: [
            { field: 'booking_code', code: 'booking_in_progress', message: 'BK-0042' },
            { field: 'holder', code: 'booking_in_progress', message: 'Ana Lee' },
            { field: 'ends_at', code: 'booking_in_progress', message: '2026-12-21T12:00:00Z' },
          ] } },
        });
      }
      const created = job(`j-${jobs.length + 1}`, body.action, choice('queued', 'Queued'), { params: body.params });
      jobs.unshift(created);
      return route.fulfill({ status: 201, json: { data: created } });
    }
    const detail = /^\/55\/commands\/([^/]+)$/.exec(path);
    if (detail) return route.fulfill({ json: { data: { ...jobs.find((row) => row.id === detail[1]), has_result: true } } });
    const cancel = /^\/55\/commands\/([^/]+)\/actions\/cancel$/.exec(path);
    if (cancel) {
      const index = jobs.findIndex((row) => row.id === cancel[1]);
      jobs[index] = { ...jobs[index], status: choice('cancelled', 'Cancelled'), completed_at: '2026-12-21T10:01:00Z' };
      return route.fulfill({ json: { data: jobs[index] } });
    }
    return route.fulfill({ json: paged([]) });
  });
  await page.route('**/api/software-packages**', async (route) => {
    const url = new URL(route.request().url());
    const id = Number(/\/software-packages\/(\d+)/.exec(url.pathname)?.[1]);
    if (id) return route.fulfill({ json: { data: PACKAGES.find((row) => row.id === id) } });
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    return route.fulfill({ json: paged(PACKAGES.filter((row) => row.name.includes(q)).map((row) => ({ ...row, versions: undefined }))) });
  });
  await page.route('**/api/agent-commands**', async (route) => {
    const params = new URL(route.request().url()).searchParams;
    listRequests.push(params.toString());
    const statuses = params.get('status')?.split(',');
    return route.fulfill({ json: paged(listed(jobs).filter((row) => !statuses || statuses.includes(row.status.value))) });
  });
  return { writes, listRequests };
}

async function openSoftwareTab(page: Page) {
  await page.goto('/lab-equipment/computing');
  await page.getByRole('button', { name: 'Agent: Online' }).first().click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Last heartbeat' });
  await dialog.getByRole('tab', { name: 'Software' }).click();
  return dialog.getByRole('region', { name: 'Software' });
}

test('installs a package found in the repository and follows the job', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const { writes } = await mockSoftware(page);
  const panel = await openSoftwareTab(page);
  await expect(panel.getByText('3 packages · 1 update available')).toBeVisible();

  await panel.getByRole('button', { name: 'Install software' }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Install software on' });
  await expect(dialog.getByRole('button', { name: 'Install', exact: true })).toBeDisabled();
  await dialog.getByRole('combobox', { name: 'Package' }).fill('git');
  await page.getByRole('option', { name: 'Git' }).or(page.locator('.lm-ui-select-item-option', { hasText: 'Git' })).last().click();
  // The newest stable version is chosen; the pre-release and the one without a checksum are not.
  await expect(dialog.getByText(/^2\.47\.1 · 20 Nov 2026$/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Install', exact: true }).click();

  await expect(page.getByText('git 2.47.1 queued')).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0].body).toEqual({ action: 'install_software', params: { package_name: 'git', version: '2.47.1' }, ttl_seconds: 300 });
  expect(writes[0].key).toMatch(/^[0-9a-f-]{36}$/);

  // One job at a time: nothing else can start until it ends or is cancelled.
  const tracker = panel.getByRole('status', { name: 'Running command' });
  await expect(tracker.getByText('git 2.47.1')).toBeVisible();
  await expect(tracker.getByText('Installing')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Install software' })).toBeDisabled();
  await expect(panel.getByRole('button', { name: 'Update 7zip' })).toBeDisabled();
  await tracker.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Cancel command' }).click();
  await expect(tracker).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Install software' })).toBeEnabled();
});

test('changes a version, warns about an older one, and leaves protected packages alone', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const { writes } = await mockSoftware(page);
  const panel = await openSoftwareTab(page);
  await expect(panel.getByRole('button', { name: /chocolatey/ })).toHaveCount(0);
  // Not in the repository: it can be removed, but there is no version to change to.
  await expect(panel.getByRole('button', { name: 'Remove local-driver' })).toBeEnabled();
  await expect(panel.getByRole('button', { name: /(Update|Change version of) local-driver/ })).toHaveCount(0);

  await panel.getByRole('button', { name: 'Update 7zip' }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Change the version of 7zip' });
  await expect(dialog.getByText('23.1.0 is installed now.')).toBeVisible();
  await expect(dialog.getByText(/^24\.8\.0 · 20 Nov 2026$/)).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Version' }).click();
  await page.locator('.lm-ui-select-item-option', { hasText: '22.1.0' }).click();
  await expect(dialog.getByText('22.1.0 is older than 23.1.0')).toBeVisible();
  await dialog.getByRole('button', { name: 'Change version', exact: true }).click();
  await expect(page.getByText('7zip 22.1.0 queued')).toBeVisible();
  expect(writes.map((row) => row.body)).toEqual([
    { action: 'install_software', params: { package_name: '7zip', version: '22.1.0' }, ttl_seconds: 300 },
  ]);
});

test('removing during a booking needs a reason', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const { writes } = await mockSoftware(page, { booked: true });
  const panel = await openSoftwareTab(page);
  await panel.getByRole('button', { name: 'Remove 7zip' }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Remove 7zip from' });
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(dialog.getByText('Someone is using this computer')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Remove', exact: true })).toBeDisabled();
  await dialog.getByText('Remove anyway', { exact: true }).click();
  await dialog.getByRole('button', { name: 'Remove anyway' }).click();
  await expect(dialog.getByText('Say why this cannot wait.')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('Ana asked for it');
  await dialog.getByRole('button', { name: 'Remove anyway' }).click();
  await expect(page.getByText('Removal of 7zip queued')).toBeVisible();
  expect(writes[1].body).toEqual({
    action: 'remove_software', params: { package_name: '7zip' }, ttl_seconds: 300, is_booking_override: true, reason: 'Ana asked for it',
  });
  expect(writes[1].key).not.toEqual(writes[0].key);
});

test('the same job can be tried again after a refusal', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const { writes } = await mockSoftware(page);
  const keys: (string | null)[] = [];
  // The backend repeats its answer for a key it has seen.
  await page.route('**/api/agents/55/commands', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    keys.push(route.request().headers()['idempotency-key'] ?? null);
    if (keys.at(-1) !== keys[0]) return route.fallback();
    return route.fulfill({ status: 409, json: { error: { code: 'command_already_open', message: 'Open.', details: [] } } });
  });
  const panel = await openSoftwareTab(page);
  await panel.getByRole('button', { name: 'Remove 7zip' }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Remove 7zip from' });
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('Removal of 7zip queued')).toBeVisible();
  expect(new Set(keys).size).toBe(2);
  expect(writes).toHaveLength(1);
});

test('says why a computer or the repository cannot be used', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockSoftware(page, {
    overview: {
      not_ready_reason: choice('chocolatey_missing', 'Chocolatey is not installed on this computer'),
      catalog: { is_configured: true, synced_at: '2026-12-21T09:00:00Z', error_code: 'access_denied' },
    },
  });
  const panel = await openSoftwareTab(page);
  await expect(panel.getByText('This computer cannot install software yet')).toBeVisible();
  await expect(panel.getByText(/refused the server's access token/)).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Install software' })).toBeDisabled();
  await expect(panel.getByRole('button', { name: 'Remove 7zip' })).toBeDisabled();
});

test('the job list covers all computers, filters by outcome and shows the installer output', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const { listRequests } = await mockSoftware(page, {
    seed: [
      job('b', 'install_software', choice('succeeded', 'Succeeded'), {
        ...DONE, result_code: 'reboot_required', result_detail: 'git 2.47.1 is installed.',
        result: { exit_code: 3010, output: 'The install of git was successful.', duration_ms: 109000, is_reboot_required: true, is_truncated: false, is_timed_out: false },
      }),
      job('a', 'remove_software', choice('failed', 'Failed'), {
        ...DONE, params: { package_name: 'old-tool' }, result_code: 'still_installed', result_detail: 'old-tool 1.0.0 is still installed.', equipment: { id: 202, name: 'PC-ADAS-02' },
      }),
    ],
  });
  await page.goto('/software-jobs?agent=55&computer=PC-ADAS-01');
  const table = page.getByRole('table', { name: 'Software jobs' });
  await expect(table.getByText('git 2.47.1')).toBeVisible();
  await expect(table.getByText('restart the computer to finish')).toBeVisible();
  await expect(table.getByText('old-tool 1.0.0 is still installed.')).toBeVisible();
  expect(new URLSearchParams(listRequests[0]).get('agent_id')).toBe('55');
  expect(new URLSearchParams(listRequests[0]).get('action')).toBe('install_software,remove_software');

  await page.getByRole('button', { name: 'View result on PC-ADAS-01' }).click();
  const result = page.getByRole('dialog').filter({ hasText: 'Install software: PC-ADAS-01' });
  await expect(result.getByText('Restart the computer to finish')).toBeVisible();
  await expect(result.getByLabel('Installer output')).toHaveText('The install of git was successful.');
  await result.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('radio', { name: 'Not completed' }).check();
  await expect(table.getByText('git 2.47.1')).toHaveCount(0);
  await expect(table.getByText('old-tool 1.0.0 is still installed.')).toBeVisible();
  await page.getByRole('radio', { name: 'Running' }).check();
  await expect(page.getByText('No matching jobs')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(table.getByText('git 2.47.1')).toBeVisible();
  expect(new URLSearchParams(listRequests.at(-1)).get('agent_id')).toBeNull();
});

test('without agent.manage there is no Software tab and no job list', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: MOCK_USER.data.effective_permissions.labs.map((row) => row.value) });
  const { listRequests } = await mockSoftware(page);
  await page.goto('/lab-equipment/computing');
  await page.getByRole('button', { name: 'Agent: Online' }).first().click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Last heartbeat' });
  await expect(dialog.getByText('Details')).toBeVisible();
  await expect(dialog.getByRole('tab')).toHaveCount(0);
  await page.goto('/software-jobs');
  await expect(page.getByRole('heading', { name: 'Software jobs' })).toHaveCount(0);
  expect(listRequests).toHaveLength(0);
});
