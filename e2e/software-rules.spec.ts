import { expect, test, type Page } from '@playwright/test';
import { MOCK_USER, setupAuthenticatedSession } from './support/mocks';
import { mockSoftwareApi, mockSoftwareRules, ruleComputer, softwareRule } from './support/software';

const permissions = [...MOCK_USER.data.effective_permissions.labs.map((row) => row.value), 'agent.manage'];
const choice = (value: string, label: string) => ({ value, label });

const seed = () => [
  softwareRule('r-1', 'git', [
    ruleComputer(55, 'current', { installed_version: '2.47.1', is_test: true }),
    ruleComputer(56, 'failed', { installed_version: '2.40.0', detail: 'The installer ended with code 1603.' }),
    ruleComputer(57, 'waiting', { installed_version: '2.40.0', waits_for: choice('computer_offline', 'The computer is offline') }),
  ], { test_agent_ids: [55] }),
];

async function open(page: Page, rules: ReturnType<typeof seed>) {
  await setupAuthenticatedSession(page, { permissions });
  await mockSoftwareApi(page);
  const api = await mockSoftwareRules(page, rules);
  await page.goto('/software/updates');
  await expect(page.getByRole('heading', { name: 'Automatic updates', exact: true })).toBeVisible();
  return api;
}

const table = (page: Page) => page.getByRole('table', { name: 'Automatic updates' });

test('adds software that stays at the newest version, with a test computer first', async ({ page }) => {
  const api = await open(page, []);
  await expect(page.getByText('Nothing is updated automatically yet')).toBeVisible();
  await page.getByRole('button', { name: 'Add software' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Update software automatically' });
  await dialog.getByRole('button', { name: 'Start updating' }).click();
  await expect(dialog.getByText('Choose the software.')).toBeVisible();
  expect(api.writes).toHaveLength(0);

  await dialog.getByRole('combobox', { name: 'Software' }).click();
  await page.keyboard.type('wire');
  await page.locator('.lm-ui-select-item-option', { hasText: 'Wireshark' }).click();
  await dialog.getByRole('checkbox', { name: 'Try them on test computers first' }).check();
  await dialog.getByRole('button', { name: 'Start updating' }).click();
  await expect(dialog.getByText('Choose at least one test computer.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Choose test computers' }).click();
  const picker = page.getByRole('dialog', { name: 'Choose test computers' });
  await picker.getByRole('checkbox', { name: /PC-ADAS-01/ }).check();
  await picker.getByRole('checkbox', { name: /PC-RADAR-02/ }).check(); // not ready now, which does not matter to a rule
  await picker.getByRole('button', { name: 'Use 2 computers' }).click();
  await expect(dialog.getByText('PC-ADAS-01, PC-RADAR-02')).toBeVisible();
  await dialog.getByRole('button', { name: 'Start updating' }).click();
  await expect(dialog).toHaveCount(0);
  expect(api.writes[0].body).toEqual({ package_name: 'wireshark', scope: 'installed', test_agent_ids: [55, 58] });
  expect(api.writes[0].key).toMatch(/^[0-9a-f-]{36}$/);
  await expect(table(page).getByText('Always the newest')).toBeVisible();
  await expect(table(page).getByText('Updating', { exact: true })).toBeVisible();
});

test('shows how every computer stands and why one failed', async ({ page }) => {
  await open(page, seed());
  await expect(table(page).getByText('1 of 3 up to date')).toBeVisible();
  await expect(table(page).getByText('1 failed')).toBeVisible();
  await table(page).getByRole('button', { name: 'Git', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Git' });
  const rows = dialog.getByRole('table', { name: 'Computers' }).locator('tr.lm-ui-table-row');
  await expect(rows).toHaveCount(3);
  await expect(dialog.getByText('Offline. It is updated when it is back.')).toBeVisible();
  await expect(rows.filter({ hasText: 'PC-ADAS-01' }).getByText('Test')).toBeVisible();
  await dialog.getByRole('button', { name: /^Failed 1/ }).click();
  await expect(rows).toHaveCount(1);
  await expect(dialog.getByText('The installer ended with code 1603.')).toBeVisible();
});

test('changes a rule to a fixed version on chosen computers', async ({ page }) => {
  const api = await open(page, seed());
  await page.getByRole('button', { name: 'Edit Git' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change updates of Git' });
  await expect(dialog.getByRole('checkbox', { name: 'Try them on test computers first' })).toBeChecked();
  await dialog.getByRole('radio', { name: 'Stay on one version' }).check();
  await expect(dialog.getByRole('checkbox', { name: 'Try them on test computers first' })).toHaveCount(0);
  await dialog.getByRole('combobox', { name: 'Version' }).click();
  await page.locator('.lm-ui-select-item-option', { hasText: '2.47.1' }).click();
  await dialog.getByRole('radio', { name: 'Only the computers I choose' }).check();
  await dialog.getByRole('button', { name: 'Choose computers' }).click();
  await page.getByRole('dialog', { name: 'Choose computers' }).getByRole('checkbox', { name: /PC-ADAS-02/ }).check();
  await page.getByRole('button', { name: 'Use 1 computer' }).click();
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toHaveCount(0);
  expect(api.writes[0].body).toEqual({ package_name: 'git', scope: 'selected', version: '2.47.1', agent_ids: [56], replaces_id: 'r-1' });
  await expect(table(page).getByText('Stays on this version')).toBeVisible();
});

test('says when somebody else changed the rule meanwhile', async ({ page }) => {
  await open(page, seed());
  await page.route('**/api/software-rules', (route) => (route.request().method() === 'POST'
    ? route.fulfill({ status: 409, json: { error: { code: 'rule_ended', message: 'Ended.', details: [] } } })
    : route.fallback()));
  await page.getByRole('button', { name: 'Edit Git' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change updates of Git' });
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Somebody else changed or ended this rule meanwhile');
});

test('pauses, resumes and stops', async ({ page }) => {
  const api = await open(page, seed());
  await page.getByRole('button', { name: 'Pause Git' }).click();
  await expect(table(page).getByText('Paused', { exact: true })).toBeVisible();
  await table(page).getByRole('button', { name: 'Git', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Git' }).getByText(/Nothing is updated until you resume it/)).toBeVisible();
  await page.getByRole('dialog', { name: 'Git' }).getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Resume Git' }).click();
  await expect(table(page).getByText('1 failed')).toBeVisible();
  await page.getByRole('button', { name: 'Stop updating Git' }).click();
  await page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: 'Stop updating' }).click();
  await expect(page.getByText('Nothing is updated automatically yet')).toBeVisible();
  expect(api.rules).toHaveLength(0);
});

test('another page can open a rule, which also says who lost its agent', async ({ page }) => {
  const rules = seed();
  rules[0].without_agent = [{ equipment: { id: 9, name: 'PC-OLD-01' }, is_test: false }];
  await setupAuthenticatedSession(page, { permissions });
  await mockSoftwareApi(page);
  await mockSoftwareRules(page, rules);
  await page.goto('/software/updates?rule=r-1');
  await page.getByRole('dialog', { name: 'Git' }).getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('dialog', { name: 'Change updates of Git' }).getByText('PC-OLD-01 has no agent any more')).toBeVisible();
});
