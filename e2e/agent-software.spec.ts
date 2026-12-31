import { expect, test, type Page } from '@playwright/test';
import { MOCK_USER, setupAuthenticatedSession } from './support/mocks';
import { STATE, computer, jobCommand, mockSoftwareApi, mockSoftwareRules, softwareJob } from './support/software';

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
    const detail = /^\/\d+\/commands\/([^/]+)$/.exec(path);
    if (detail) return route.fulfill({ json: { data: { id: detail[1], result: RESULT } } });
    const rows = path === '' ? [AGENT] : [];
    return route.fulfill({ json: { data: rows, meta: { pagination: { count: rows.length, next: null } } } });
  });
}

const table = (page: Page, name: string) => page.getByRole('table', { name, exact: true });
const row = (page: Page, tableName: string, name: string) => table(page, tableName).getByRole('row').filter({ hasText: name });
/** The rows with data: not the hidden one that measures the columns, and not an opened detail. */
const dataRows = (page: Page, name: string) => table(page, name).locator('tr.lm-ui-table-row');
const summary = (page: Page) => page.getByRole('region', { name: 'Summary' });
const next = (page: Page, name: string) => summary(page).getByRole('button', { name }).click();
const confirm = (page: Page, name: string) => page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name }).click();

/** Two packages on three computers: one is done, one failed, and one waits. */
const mixed = () => [
  softwareJob('a1', 55, '7zip', { batch_id: 'b-9', version: '24.8.0', state: STATE.succeeded, can_cancel: false, has_result: true, command: jobCommand('c1', 'succeeded'), completed_at: '2026-12-21T10:02:00Z' }),
  softwareJob('a2', 55, 'git', { batch_id: 'b-9', version: '2.47.1', state: STATE.succeeded, can_cancel: false, has_result: true, command: jobCommand('c2', 'succeeded'), completed_at: '2026-12-21T10:04:00Z' }),
  softwareJob('b1', 56, '7zip', { batch_id: 'b-9', version: '24.8.0', state: STATE.succeeded, can_cancel: false, has_result: true, command: jobCommand('c3', 'succeeded'), completed_at: '2026-12-21T10:02:00Z' }),
  softwareJob('b2', 56, 'git', {
    batch_id: 'b-9', version: '2.47.1', state: STATE.not_completed, can_cancel: false, has_result: true, completed_at: '2026-12-21T10:03:00Z',
    command: jobCommand('c4', 'failed', { result_code: 'install_failed', result_detail: 'The installer ended with code 1603.' }),
  }),
  softwareJob('c1', 57, '7zip', { batch_id: 'b-9', version: '24.8.0', waits_for: choice('computer_offline', 'The computer is offline') }),
  softwareJob('c2', 57, 'git', { batch_id: 'b-9', version: '2.47.1', waits_for: choice('computer_offline', 'The computer is offline') }),
];

test('deploys packages from the catalog to several computers and follows them to the end', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockAgent(page);
  const api = await mockSoftwareApi(page);
  await page.goto('/software/catalog');
  await expect(row(page, 'Software', '7-Zip')).toContainText('3 of 4');
  await expect(row(page, 'Software', '7-Zip')).toContainText('2 outdated');
  await expect(row(page, 'Software', 'PuTTY')).toContainText('No computer');
  await page.getByRole('radio', { name: 'Updates 2' }).check();
  await expect(row(page, 'Software', 'Version control')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Choose 7-Zip' }).check();
  await page.getByRole('radio', { name: 'All 8' }).check();
  await page.getByRole('checkbox', { name: 'Choose Wireshark' }).check();
  await expect(page.getByText('2 selected')).toBeVisible(); // the first one is kept while the list changes
  await page.getByRole('status').getByRole('button', { name: 'Deploy' }).click();

  // The packages are chosen, so it starts with the computers.
  await expect(page).toHaveURL(/\/software\/deployments\/new$/);
  await expect(row(page, 'Computers', 'PC-ADAS-01')).toContainText('23.1.0');
  await expect(row(page, 'Computers', 'PC-ADAS-01')).toContainText('24.8.0');
  await expect(row(page, 'Computers', 'PC-RADAR-02')).toContainText('Chocolatey is not installed on this computer.');
  await expect(page.getByRole('checkbox', { name: 'Choose PC-RADAR-02' })).toBeDisabled();
  await next(page, 'Next: options');
  await expect(summary(page).getByRole('alert')).toHaveText('Choose at least one computer.');
  await page.getByRole('checkbox', { name: 'Choose PC-ADAS-01' }).check();
  await page.getByRole('checkbox', { name: 'Choose PC-RADAR-01' }).check();
  await expect(summary(page).getByText(/^PC-RADAR-01 is offline\./)).toBeVisible();
  await next(page, 'Next: options');
  await next(page, 'Next: review');
  await expect(page.getByRole('region', { name: 'Review' })).toContainText('PC-ADAS-01, PC-RADAR-01');
  await expect(summary(page).getByText('4 changes: 2 packages on 2 computers.')).toBeVisible();
  expect(api.writes).toHaveLength(0);
  await next(page, 'Start deployment');

  await expect(page).toHaveURL(/\/software\/deployments\/b-1$/);
  await expect(page.getByRole('heading', { name: /^7-Zip 24\.8\.0 and 1 more/ })).toBeVisible();
  expect(api.writes).toHaveLength(1);
  expect(api.writes[0].key).toMatch(/^[0-9a-f-]{36}$/);
  expect(api.writes[0].body).toEqual({
    agent_ids: [55, 57],
    changes: [
      { action: 'install_software', package_name: '7zip', version: '24.8.0' },
      { action: 'install_software', package_name: 'wireshark', version: '4.4.2' },
    ],
  });
  for (const job of api.jobs) Object.assign(job, { state: STATE.running, can_cancel: false, command: jobCommand(job.id, 'acked') });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('In progress');
  for (const job of api.jobs) Object.assign(job, { state: STATE.succeeded, command: jobCommand(job.id, 'succeeded'), completed_at: '2026-12-21T10:02:00Z' });
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Completed', { timeout: 10_000 }); // it follows by itself
  await expect(page.getByText('2 of 2 computers done')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel the rest' })).toHaveCount(0);
});

test('chooses an older version, removes with a confirmation, and needs a reason during a booking', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockAgent(page);
  const api = await mockSoftwareApi(page);
  await page.goto('/software/deployments/new?agents=55');
  await next(page, 'Next: computers');
  await expect(summary(page).getByRole('alert')).toHaveText('Choose at least one package.');
  await expect(row(page, 'Software', '7-Zip')).toContainText('23.1.0'); // what this computer has
  await page.getByRole('checkbox', { name: 'Choose 7-Zip' }).check();
  await summary(page).getByRole('combobox', { name: 'What to do with 7-Zip' }).click();
  await page.locator('.lm-ui-select-item-option', { hasText: 'Install 22.1.0' }).click();
  await page.getByRole('checkbox', { name: 'Choose Git' }).check();
  await summary(page).getByRole('combobox', { name: 'What to do with Git' }).click();
  await page.locator('.lm-ui-select-item-option', { hasText: 'Remove' }).last().click();
  // What did not come from the repository can only be removed; what Lab Mango needs cannot.
  const others = page.getByRole('list', { name: 'Other packages' });
  await others.getByRole('button', { name: 'Remove local-driver' }).click();
  await expect(others.getByRole('button', { name: /chocolatey/ })).toHaveCount(0);

  await next(page, 'Next: computers');
  await expect(row(page, 'Computers', 'PC-ADAS-01')).toContainText('22.1.0');
  await expect(row(page, 'Computers', 'PC-ADAS-01')).toContainText('removed');
  await next(page, 'Next: options');
  await page.getByRole('radio', { name: 'Install anyway' }).check();
  await next(page, 'Next: review');
  await expect(summary(page).getByRole('alert')).toHaveText('Say why this cannot wait.');
  await page.getByRole('textbox', { name: 'Reason' }).fill('Ana asked for it');
  await next(page, 'Next: review');
  await next(page, 'Start deployment');
  expect(api.writes).toHaveLength(0);
  await confirm(page, 'Remove and start');
  await expect(page).toHaveURL(/\/software\/deployments\/b-1$/);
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

test('says what is wrong, leaves out a computer that is not ready, and starts again with a new key', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const api = await mockSoftwareApi(page, { catalog: { error_code: 'access_denied' } });
  const keys: (string | null)[] = [];
  await page.route('**/api/software-batches', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    keys.push(route.request().headers()['idempotency-key'] ?? null);
    if (keys.length > 1) return route.fallback();
    return route.fulfill({ status: 422, json: { error: { code: 'validation_failed', message: 'Invalid.', details: [
      { field: 'changes.0.version', code: 'invalid', message: 'The repository has no putty 0.82.0 that can be installed.' },
    ] } } });
  });
  await page.goto('/software/deployments/new?agents=57,58');
  await expect(page.getByText(/refused the server's access token/)).toBeVisible();
  await page.getByRole('checkbox', { name: 'Choose PuTTY' }).check();
  await next(page, 'Next: computers');
  await expect(page.getByText('Left out: PC-RADAR-02')).toBeVisible();
  await next(page, 'Next: options');
  await next(page, 'Next: review');
  await next(page, 'Start deployment');
  await expect(summary(page).getByRole('alert')).toContainText('The repository has no putty 0.82.0');
  await next(page, 'Start deployment');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Waiting');
  expect(new Set(keys).size).toBe(2);
  expect(api.writes[0].body.agent_ids).toEqual([57]);

  await page.getByRole('button', { name: 'Cancel the rest' }).click();
  await confirm(page, 'Cancel the rest');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Cancelled');
});

test('one deployment shows what happened where, why something failed, and tries it again', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockAgent(page);
  const api = await mockSoftwareApi(page, { seed: mixed() });
  await page.goto('/software/deployments/b-9');
  await expect(page.getByText('1 of 3 computers done')).toBeVisible();
  const computers = table(page, 'Computers');
  await expect(dataRows(page, 'Computers').first()).toContainText('PC-ADAS-02'); // the failed one first
  await expect(computers.getByText('Git 2.47.1: The installer ended with code 1603.')).toBeVisible();
  await expect(computers.getByLabel('End of the installer output')).toHaveText('The install of git was successful.');
  await expect(computers.getByText('Offline. It starts when the computer is back.')).toBeVisible();

  await page.getByRole('button', { name: /^Waiting 1/ }).click();
  await expect(computers.getByText('PC-ADAS-02')).toHaveCount(0);
  await page.getByRole('button', { name: /^Waiting 1/ }).click();
  await computers.getByRole('button', { name: /^7-Zip 24\.8\.0 on PC-ADAS-01: Succeeded/ }).click();
  const result = page.getByRole('dialog').filter({ hasText: 'PC-ADAS-01' });
  await expect(result.getByLabel('Installer output')).toHaveText('The install of git was successful.');
  await result.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('tab', { name: 'Packages (2)' }).click();
  await expect(row(page, 'Packages', 'Git')).toContainText('1 of 3 done, 1 failed');

  await page.getByRole('tab', { name: 'Computers (3)' }).click();
  await page.getByRole('button', { name: 'Try Git 2.47.1 on PC-ADAS-02 again' }).click();
  await expect(page).toHaveURL(/\/software\/deployments\/b-1$/);
  expect(api.writes[0].body).toEqual({ agent_ids: [56], changes: [{ action: 'install_software', package_name: 'git', version: '2.47.1' }] });

  await page.goto('/software/deployments/b-9');
  await page.getByRole('button', { name: 'Retry failed' }).click();
  await expect(page).toHaveURL(/\/software\/deployments\/b-9-again$/);
  expect(api.retries).toEqual(['b-9']);
});

test('the list of deployments filters, searches and opens one', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  const api = await mockSoftwareApi(page, {
    seed: [
      ...mixed(),
      softwareJob('d1', 55, 'putty', { batch_id: 'b-8', version: '0.82.0', state: STATE.not_completed, can_cancel: false, result_detail: 'This version is not in the repository.' }),
      softwareJob('e1', 56, 'vscode', { batch_id: 'b-7', version: '1.96.2', state: STATE.succeeded, can_cancel: false }),
    ],
    batches: { 'b-7': { rule_id: 'r-1' } },
  });
  await page.goto('/software-jobs'); // the old address
  await expect(page).toHaveURL(/\/software\/deployments$/);
  const rows = dataRows(page, 'Deployments');
  await expect(rows).toHaveCount(3);
  await expect(row(page, 'Deployments', '7-Zip 24.8.0')).toContainText('3 computers');
  await page.getByRole('radio', { name: 'Failed 1' }).check();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('PuTTY 0.82.0');
  await page.getByRole('radio', { name: 'All', exact: true }).check();
  await page.getByRole('combobox', { name: 'Started by' }).click();
  await page.locator('.lm-ui-select-item-option', { hasText: 'Automatic updates' }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Visual Studio Code 1.96.2');
  await page.getByRole('textbox', { name: 'Search deployments' }).or(page.getByRole('searchbox', { name: 'Search deployments' })).fill('nothing');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(rows).toHaveCount(3);
  await rows.filter({ hasText: 'PuTTY' }).getByRole('button', { name: 'Actions for PuTTY 0.82.0' }).click();
  await page.getByRole('menuitem', { name: 'Retry failed' }).click();
  await expect(page).toHaveURL(/\/software\/deployments\/b-8-again$/);
  expect(api.retries).toEqual(['b-8']);
});

test('the overview shows the numbers and leads to what needs somebody', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockSoftwareApi(page, { seed: mixed() });
  await page.goto('/software');
  const numbers = page.getByRole('region', { name: 'Numbers' });
  await expect(numbers.getByText('50%')).toBeVisible();
  await expect(numbers.getByText('3 of 6 installations')).toBeVisible();
  await expect(numbers.getByText('2 ready')).toBeVisible();
  const attention = page.getByRole('region', { name: 'Needs attention' });
  await expect(attention.getByText('PC-RADAR-02 cannot install software')).toBeVisible();
  await attention.getByRole('link', { name: 'Open: Git 2.47.1 failed on 1 computer' }).click();
  await expect(page).toHaveURL(/\/software\/deployments\/b-9$/);
  await page.goBack();
  await numbers.getByRole('link', { name: 'See updates' }).click();
  await expect(page.getByRole('radio', { name: 'Updates 2' })).toBeChecked();
});

test('the computers page filters, and deploys to the ticked ones', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockAgent(page);
  await mockSoftwareApi(page, { computers: [
    computer(55, 'PC-ADAS-01', { booking_ends_at: '2026-12-21T15:00:00Z' }), computer(56, 'PC-ADAS-02'),
    computer(57, 'PC-RADAR-01', { availability: choice('offline', 'Offline') }),
  ] });
  await page.goto('/software/computers');
  await expect(row(page, 'Computers', 'PC-ADAS-01')).toContainText('2 outdated');
  await expect(row(page, 'Computers', 'PC-ADAS-01')).toContainText('In use until');
  await expect(row(page, 'Computers', 'PC-ADAS-02')).toContainText('Up to date');
  await page.getByRole('radio', { name: 'Offline 1' }).check();
  await expect(dataRows(page, 'Computers')).toHaveCount(1);
  await page.getByRole('radio', { name: 'All 3' }).check();
  await page.getByRole('button', { name: 'PC-ADAS-01', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('tab', { name: 'Software' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
  await page.getByRole('checkbox', { name: 'Choose PC-ADAS-01' }).check();
  await page.getByRole('checkbox', { name: 'Choose PC-ADAS-02' }).check();
  await page.getByRole('button', { name: 'Deploy software' }).click();
  await expect(page).toHaveURL(/\/software\/deployments\/new\?agents=55(,|%2C)56$/);
  await expect(summary(page).getByText('PC-ADAS-01, PC-ADAS-02')).toBeVisible();
});

test('several packages of the catalog are updated automatically in one step', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: managerPermissions });
  await mockSoftwareApi(page, { managed: { git: [{ id: 'r-1', version: null, scope: choice('installed', ''), is_paused: false }] } });
  const rules = await mockSoftwareRules(page, []);
  await page.goto('/software/catalog');
  await expect(row(page, 'Software', 'Version control')).toContainText('Always the newest');
  for (const name of ['7-Zip', 'Git', 'Visual Studio Code']) await page.getByRole('checkbox', { name: `Choose ${name}` }).check();
  await page.getByRole('button', { name: 'Update automatically' }).click();
  await expect(page.getByText('Keep 2 packages at the newest version?')).toBeVisible(); // Git is already
  await confirm(page, 'Update automatically');
  await expect.poll(() => rules.writes.map((write) => write.body)).toEqual([
    { package_name: '7zip', scope: 'installed' }, { package_name: 'vscode', scope: 'installed' },
  ]);
});

test('the Software tab of a computer shows what it has and leads to a new deployment', async ({ page }) => {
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
  await expect(page).toHaveURL(/\/software\/deployments\/new\?agents=55$/);
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'New deployment', exact: true })).toBeVisible();
});

test('without agent.manage there is no Software tab and no software page', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: MOCK_USER.data.effective_permissions.labs.map((item) => item.value) });
  await mockAgent(page);
  const api = await mockSoftwareApi(page);
  await page.goto('/lab-equipment/computing');
  await page.getByRole('button', { name: 'Agent: Online' }).first().click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Last heartbeat' });
  await expect(dialog.getByText('Details')).toBeVisible();
  await expect(dialog.getByRole('tab')).toHaveCount(0);
  for (const path of ['', '/catalog', '/computers', '/deployments', '/deployments/new', '/deployments/b-1', '/updates']) {
    await page.goto(`/software${path}`);
    await expect(page.getByText('Lab Mango').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: /^(Software|Deployment|New deployment|Automatic updates)/ })).toHaveCount(0);
  }
  expect(api.requests).toHaveLength(0);
});
