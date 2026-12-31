import { expect, test, type Page } from '@playwright/test';
import { MOCK_USER, setupAuthenticatedSession } from './support/mocks';
import { STATE, jobCommand, mockSoftwareApi, softwareJob } from './support/software';

const choice = (value: string, label: string) => ({ value, label });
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

const RESULT = { exit_code: 3010, output: 'The install of git was successful.', duration_ms: 109000, is_reboot_required: true, is_truncated: false };

/** One active agent and what its computer has. `overview` replaces parts of the installed list. */
async function mockAgent(page: Page, overview: Record<string, unknown> = {}) {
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
  await page.route('**/api/agents**', (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^.*\/api\/agents/, '');
    if (path === '/55/software') return route.fulfill({ json: { data: software } });
    const detail = /^\/55\/commands\/([^/]+)$/.exec(path);
    if (detail) return route.fulfill({ json: { data: { id: detail[1], result: RESULT } } });
    const rows = path === '' ? [AGENT] : [];
    return route.fulfill({ json: { data: rows, meta: { pagination: { count: rows.length, next: null } } } });
  });
}

const changes = (page: Page) => page.getByRole('region', { name: 'Changes' });
const packages = (page: Page) => page.getByRole('table', { name: 'Packages' });
const row = (page: Page, name: string) => packages(page).getByRole('row').filter({ has: page.getByRole('checkbox', { name: `Choose ${name}`, exact: true }) });

test('installs several packages on several computers and follows them to the end', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const api = await mockSoftwareApi(page);
  await page.goto('/software');
  // Without a computer there is nothing to compare with, but the list is there.
  await expect(row(page, 'Wireshark')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Updates' })).toBeDisabled();

  await page.getByRole('button', { name: 'Choose computers' }).first().click();
  const picker = page.getByRole('dialog', { name: 'Choose computers' });
  await expect(picker.getByRole('checkbox', { name: /PC-RADAR-02/ })).toBeDisabled();
  await expect(picker.getByText('Chocolatey is not installed on this computer.')).toBeVisible();
  await picker.getByRole('checkbox', { name: /PC-ADAS-01/ }).check();
  await picker.getByRole('checkbox', { name: /PC-ADAS-02/ }).check();
  await picker.getByRole('button', { name: 'Use 2 computers' }).click();
  await expect(page).toHaveURL(/agents=55(,|%2C)56/);
  await expect(row(page, '7-Zip')).toContainText('2 versions');
  await expect(row(page, 'Git')).toContainText('2.47.1');
  await expect(row(page, 'Visual Studio Code')).toContainText('1.95.0 on 1 of 2');

  await page.getByRole('radio', { name: 'Updates' }).check();
  await expect(row(page, 'Git')).toHaveCount(0);
  await packages(page).getByRole('checkbox', { name: 'Choose 7-Zip' }).check();
  await page.getByRole('radio', { name: 'All', exact: true }).check();
  await packages(page).getByRole('checkbox', { name: 'Choose Wireshark' }).check();
  await expect(changes(page).getByRole('listitem')).toHaveCount(2); // the first one is kept while the list changes
  await expect(changes(page).getByText('Already installed in this version on 1 of 2.')).toBeVisible();
  await changes(page).getByRole('button', { name: 'Apply to 2 computers' }).click();

  const progress = page.getByRole('region', { name: 'Progress' });
  await expect(progress.getByText(/^0 of 4 jobs done/)).toBeVisible();
  expect(api.writes).toHaveLength(1);
  expect(api.writes[0].key).toMatch(/^[0-9a-f-]{36}$/);
  expect(api.writes[0].body).toEqual({
    agent_ids: [55, 56],
    changes: [
      { action: 'install_software', package_name: '7zip', version: '24.8.0' },
      { action: 'install_software', package_name: 'wireshark', version: '4.4.2' },
    ],
  });

  for (const job of api.jobs) Object.assign(job, { state: STATE.succeeded, can_cancel: false, command: jobCommand(job.id, 'succeeded') });
  Object.assign(api.jobs[2], { state: STATE.not_completed, command: null, result_detail: 'This version is not in the repository.' });
  api.has[55] = { ...api.has[55], '7zip': '24.8.0' };
  await expect(progress.getByRole('heading', { name: 'Finished, 1 not completed' })).toBeVisible({ timeout: 10_000 });
  await expect(progress.getByText('This version is not in the repository.')).toBeVisible();
  await expect(row(page, '7-Zip')).not.toContainText('2 versions'); // the list is read again
  await page.reload();
  await expect(progress.getByRole('heading', { name: 'Finished, 1 not completed' })).toBeVisible();
  await progress.getByRole('button', { name: 'Choose more software' }).click();
  await expect(page.getByText('Tick the packages you want to install or update.')).toBeVisible();
});

test('chooses an older version, removes with a confirmation, and needs a reason during a booking', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockAgent(page);
  const api = await mockSoftwareApi(page);
  await page.goto('/software?agents=55');
  await packages(page).getByRole('checkbox', { name: 'Choose 7-Zip' }).check();
  await changes(page).getByRole('combobox', { name: 'What to do with 7-Zip' }).click();
  await page.locator('.lm-ui-select-item-option', { hasText: 'Install 22.1.0' }).click();
  await expect(changes(page).getByText(/^Older than what is installed/)).toBeVisible();

  await page.getByRole('radio', { name: 'Installed', exact: true }).check();
  await row(page, 'Git').getByRole('button', { name: 'Remove Git' }).click();
  await expect(row(page, 'Git')).toContainText('To remove');
  // What did not come from the repository can only be removed; what Lab Mango needs cannot.
  const others = page.getByRole('list', { name: 'Other packages' });
  await others.getByRole('button', { name: 'Remove local-driver' }).click();
  await expect(others.getByRole('button', { name: /chocolatey/ })).toHaveCount(0);

  await changes(page).getByText('Install anyway').click();
  await changes(page).getByRole('button', { name: 'Apply to PC-ADAS-01' }).click();
  await expect(changes(page).getByText('Say why this cannot wait.')).toBeVisible();
  await changes(page).getByRole('textbox', { name: 'Reason' }).fill('Ana asked for it');
  await changes(page).getByRole('button', { name: 'Apply to PC-ADAS-01' }).click();
  expect(api.writes).toHaveLength(0);
  await page.getByRole('button', { name: 'Remove and apply' }).click();
  await expect(page.getByRole('region', { name: 'Progress' })).toBeVisible();
  expect(api.writes[0].body).toEqual({
    agent_ids: [55],
    changes: [
      { action: 'install_software', package_name: '7zip', version: '22.1.0' },
      { action: 'remove_software', package_name: 'git' },
      { action: 'remove_software', package_name: 'local-driver' },
    ],
    is_booking_override: true,
    reason: 'Ana asked for it',
  });
});

test('says what is wrong, leaves out a computer that is not ready, and tries again with a new key', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const api = await mockSoftwareApi(page, { catalog: { error_code: 'access_denied' } });
  const keys: (string | null)[] = [];
  await page.route('**/api/software-batches', (route) => {
    keys.push(route.request().headers()['idempotency-key'] ?? null);
    if (keys.length > 1) return route.fallback();
    return route.fulfill({ status: 422, json: { error: { code: 'validation_failed', message: 'Invalid.', details: [
      { field: 'changes.0.version', code: 'invalid', message: 'The repository has no putty 0.82.0 that can be installed.' },
    ] } } });
  });
  await page.goto('/software?agents=57,58');
  await expect(page.getByText(/refused the server's access token/)).toBeVisible();
  await packages(page).getByRole('checkbox', { name: 'Choose PuTTY' }).check();
  await expect(changes(page).getByText(/^PC-RADAR-01 is not online\./)).toBeVisible();
  const apply = changes(page).getByRole('button', { name: 'Apply to PC-RADAR-01' });
  await apply.click();
  await expect(changes(page).getByRole('alert')).toContainText('The repository has no putty 0.82.0');
  await apply.click();
  const progress = page.getByRole('region', { name: 'Progress' });
  await expect(progress).toBeVisible();
  Object.assign(api.jobs[0], { waits_for: choice('computer_offline', 'The computer is offline') });
  await expect(progress.getByRole('heading', { name: 'Waiting for computers' })).toBeVisible({ timeout: 10_000 });
  await expect(progress.getByText('Offline. It starts when the computer is back.')).toBeVisible();
  expect(new Set(keys).size).toBe(2);
  expect(api.writes[0].body.agent_ids).toEqual([57]);

  await progress.getByRole('button', { name: 'Cancel the rest' }).click();
  await page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: 'Cancel the rest' }).click();
  await expect(progress.getByRole('heading', { name: 'Finished, 1 not completed' })).toBeVisible();
  await expect(progress.getByText('Cancelled', { exact: true })).toBeVisible();
});

test('the Software tab of a computer shows what it has and leads to the Software page', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockSoftwareApi(page);
  await mockAgent(page, { not_ready_reason: choice('chocolatey_missing', 'Chocolatey is not installed on this computer') });
  await page.goto('/lab-equipment/computing');
  await page.getByRole('button', { name: 'Agent: Online' }).first().click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Last heartbeat' });
  await dialog.getByRole('tab', { name: 'Software' }).click();
  const panel = dialog.getByRole('region', { name: 'Software' });
  await expect(panel.getByText('3 packages · 1 update available')).toBeVisible();
  await expect(panel.getByText('This computer cannot install software yet')).toBeVisible();
  await panel.getByRole('button', { name: 'Install or remove' }).click();
  await expect(page).toHaveURL(/\/software\?agents=55$/);
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Software', exact: true })).toBeVisible();
});

test('the job list covers all computers, filters, cancels and shows the installer output', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockAgent(page);
  const api = await mockSoftwareApi(page, {
    seed: [
      softwareJob('a', 55, 'git', {
        version: '2.47.1', state: STATE.succeeded, can_cancel: false, has_result: true, command: jobCommand('c-a', 'succeeded', { result_code: 'reboot_required' }),
      }),
      softwareJob('b', 56, 'old-tool', { state: STATE.not_completed, can_cancel: false, result_detail: 'This version is not in the repository.' }),
      softwareJob('c', 56, 'putty', { version: '0.82.0', waits_for: choice('computer_in_use', 'The computer is in use') }),
    ],
  });
  await page.goto('/software-jobs?agent=55&computer=PC-ADAS-01');
  const table = page.getByRole('table', { name: 'Software jobs' });
  await expect(table.getByText('git 2.47.1')).toBeVisible();
  await expect(table.getByText('restart the computer to finish')).toBeVisible();
  await expect(table.getByText('old-tool')).toHaveCount(0);
  expect(new URLSearchParams(api.requests[0].replace('jobs?', '')).get('agent_id')).toBe('55');

  await page.getByRole('button', { name: 'View result on PC-ADAS-01' }).click();
  const result = page.getByRole('dialog').filter({ hasText: 'Install software: PC-ADAS-01' });
  await expect(result.getByText('Restart the computer to finish')).toBeVisible();
  await expect(result.getByLabel('Installer output')).toHaveText('The install of git was successful.');
  await result.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('radio', { name: 'Running' }).check();
  await expect(page.getByText('No matching jobs')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(table.getByText('This version is not in the repository.')).toBeVisible();
  await expect(table.getByText('In use. It starts when the booking ends.')).toBeVisible();
  await expect(table.getByText('Not started')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel job on PC-ADAS-02' }).click();
  await page.getByRole('button', { name: 'Cancel job', exact: true }).click();
  await expect(table.getByText('cancelled by Alex Chen')).toBeVisible();
});

test('without agent.manage there is no Software tab, page or job list', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: MOCK_USER.data.effective_permissions.labs.map((item) => item.value) });
  await mockAgent(page);
  const api = await mockSoftwareApi(page);
  await page.goto('/lab-equipment/computing');
  await page.getByRole('button', { name: 'Agent: Online' }).first().click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Last heartbeat' });
  await expect(dialog.getByText('Details')).toBeVisible();
  await expect(dialog.getByRole('tab')).toHaveCount(0);
  for (const path of ['/software', '/software-jobs', '/software-rules']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: /^(Software|Automatic updates)/ })).toHaveCount(0);
  }
  expect(api.requests).toHaveLength(0);
});
