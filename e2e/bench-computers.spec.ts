import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

const computer = (id: number, name: string, ip: string, status: string, user = '') => ({
  id,
  sku: name,
  name,
  ip_address: ip,
  os_name: 'Windows 11',
  rdp_file_url: `/api/labs/dashboard/computers/${id}/rdp-file` as string | null,
  activity_status: status,
  remote_user: user,
  remote_user_display_name: user,
  remote_computer: user && 'LT-01',
  remote_ip: null,
  status_started_at: status === 'offline' ? new Date(Date.now() - 3 * 3_600_000).toISOString() : null,
});

const rdpButton = (name: string) => `Download the remote desktop (.rdp) file for ${name}`;

const bench = (id: number, name: string, computers: ReturnType<typeof computer>[]) => ({
  id,
  sku: `BN-${id}`,
  name,
  bench_group: { id: 1, name: 'ADAS Validation' },
  bench_type: { id: 1, name: 'HIL' },
  current_booking: null,
  computing: computers[0],
  computers,
  samples: [],
  licenses: [],
});

const ONE = bench(101, 'Single Bench', [computer(1, 'PC-ONE', '192.0.2.1', 'free')]);
const TWO = bench(102, 'Double Bench', [
  computer(2, 'PC-LEFT', '192.0.2.2', 'active', 'm.patel'),
  computer(3, 'PC-RIGHT', '192.0.2.3', 'offline'),
]);

/** The detail endpoint leaves out remote-access data. */
const detailOf = (row: typeof ONE) => {
  const computers = row.computers.map(({ id, sku, name, activity_status, status_started_at }) => ({
    id, sku, name, activity_status, status_started_at, last_agent_report_at: null, is_stale: null,
  }));
  return { ...row, computing: computers[0], computers, equipment_by_category: [], upcoming_bookings: [] };
};

async function openDashboard(page: Page, rows = [ONE, TWO]) {
  await setupAuthenticatedSession(page);
  await page.route(/\/api\/labs\/dashboard\?/, (route) =>
    route.fulfill({ json: { data: rows, meta: { pagination: { count: rows.length } } } }));
  await page.route('**/api/labs/dashboard/summary', (route) =>
    route.fulfill({
      json: {
        data: {
          total_benches: 2,
          activity_distribution: { free: 7, active: 7, inactive: 7, maintaining: 7, offline: 7 },
          bench_activity_distribution: { free: 1, active: 1, inactive: 0, maintaining: 0, offline: 1 },
        },
      },
    }));
  await page.route(/\/api\/labs\/dashboard\/benches\/\d+$/, (route) =>
    route.fulfill({ json: { data: detailOf(rows.find((row) => route.request().url().endsWith(`/${row.id}`))!) } }));
  await page.goto('/dashboard');
}

test.describe('Benches with several computers', () => {
  test('stay one row with a line per computer', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    await openDashboard(page);

    const double = page.getByRole('row').filter({ hasText: 'Double Bench' });
    await expect(double).toHaveCount(1);
    for (const [name, ip, status] of [['PC-LEFT', '192.0.2.2', 'Active'], ['PC-RIGHT', '192.0.2.3', 'Offline']]) {
      const lines = double.getByRole('group', { name });
      await expect(lines).toHaveCount(5); // status, name, IP, remote user, RDP
      for (const text of [name, ip, status]) await expect(lines.filter({ hasText: text })).toHaveCount(1);
      // The five lines sit at the same height, so they read as one line across the row.
      const tops = await lines.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
    }
    // Each line has its own computer's remote file and user.
    for (const name of ['PC-LEFT', 'PC-RIGHT']) {
      await expect(double.getByRole('group', { name }).getByRole('button', { name: rdpButton(name) })).toBeEnabled();
    }
    await expect(double.getByRole('group', { name: 'PC-LEFT' }).nth(3)).not.toHaveText('–');
    await expect(double.getByRole('group', { name: 'PC-RIGHT' }).nth(3)).toHaveText('–');
  });

  test('leave the row of a bench with one computer as it was', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    await openDashboard(page, [bench(101, 'Single Bench', [computer(1, 'PC-ONE', '192.0.2.1', 'free', 'm.patel')]), TWO]);

    const single = page.getByRole('row').filter({ hasText: 'Single Bench' });
    await expect(single.getByRole('group')).toHaveCount(0);
    for (const text of ['Free', 'PC-ONE', '192.0.2.1']) await expect(single.getByText(text, { exact: true })).toBeVisible();
    await expect(single.getByRole('cell').nth(5)).not.toHaveText('–');
    await expect(single.getByRole('button', { name: rdpButton('PC-ONE') })).toBeEnabled();
  });

  test('download the remote desktop file of the chosen computer with the sign-in', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    // The file is named after the SKU, like the one the server sends; the name differs here to tell them apart.
    await openDashboard(page, [bench(105, 'Own Sku', [{ ...computer(3, 'PC-RIGHT', '192.0.2.3', 'free'), sku: 'SKU-3' }])]);
    let authorization: string | undefined;
    await page.route('**/api/labs/dashboard/computers/3/rdp-file', (route) => {
      authorization = route.request().headers().authorization;
      return route.fulfill({ contentType: 'application/x-rdp', body: 'full address:s:pc-right.lab' });
    });

    const saved = page.waitForEvent('download');
    await page.getByRole('button', { name: rdpButton('PC-RIGHT') }).click();
    const download = await saved;

    expect(download.suggestedFilename()).toBe('SKU-3.rdp');
    expect(await readFile(await download.path(), 'utf8')).toBe('full address:s:pc-right.lab');
    expect(authorization).toMatch(/^Bearer .+/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('say why a remote desktop file cannot be downloaded', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    await openDashboard(page);
    await page.route('**/api/labs/dashboard/computers/1/rdp-file', (route) =>
      route.fulfill({
        status: 404,
        json: { error: { code: 'not_found', message: 'Computer with ID 1 does not exist.', details: [], request_id: 'r1' } },
      }));

    await page.getByRole('button', { name: rdpButton('PC-ONE') }).click();

    await expect(page.getByText('Unable to download the remote desktop file for PC-ONE')).toBeVisible();
  });

  test('have no remote desktop button to press without a file', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    await openDashboard(page, [bench(104, 'No Host', [{ ...computer(6, 'PC-NOHOST', '192.0.2.6', 'free'), rdp_file_url: null }])]);

    await expect(page.getByRole('button', { name: rdpButton('PC-NOHOST') })).toBeDisabled();
  });

  test('cut a long computer name off instead of printing it over the next column', async ({ page }) => {
    const name = 'HIL-ADAS-VALIDATION-COMPUTER-02-LEFT';
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDashboard(page, [bench(103, 'Long Names', [
      computer(4, name, '2001:db8:85a3:8d3:1319:8a2e:370:7348', 'free'),
      computer(5, 'PC-SHORT', '192.0.2.5', 'free'),
    ])]);

    for (const text of [name, '2001:db8:85a3:8d3:1319:8a2e:370:7348']) {
      const value = page.getByTitle(text, { exact: true });
      await expect(value).toBeVisible();
      const overflow = await value.evaluate((el) =>
        el.getBoundingClientRect().right - el.closest('td')!.getBoundingClientRect().right);
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });

  test('count once per status in the chips', async ({ page }) => {
    await openDashboard(page);
    await expect(page.getByRole('button', { name: /^Free\s*1$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Offline\s*1$/ })).toBeVisible();
  });

  test('show every computer in the bench details', async ({ page }) => {
    await openDashboard(page);
    await page.getByText('Double Bench').click();

    const dialog = page.getByRole('dialog');
    const left = dialog.getByRole('region', { name: 'PC-LEFT' });
    await expect(left).toContainText('192.0.2.2');
    await expect(left).toContainText('Active');
    await expect(left).toContainText('m.patel');
    const right = dialog.getByRole('region', { name: 'PC-RIGHT' });
    await expect(right).toContainText('192.0.2.3');
    await expect(right).toContainText('Offline');
    await expect(right).toContainText('3 h');
    await expect(right).not.toContainText('m.patel');
  });

  test('leave the details of a bench with one computer as they were', async ({ page }) => {
    const single = bench(101, 'Single Bench', [computer(1, 'PC-ONE', '192.0.2.1', 'offline', 'm.patel')]);
    await openDashboard(page, [single]);
    await page.getByText('Single Bench').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Live activity');
    await expect(dialog).toContainText('PC-ONE');
    await expect(dialog).toContainText('192.0.2.1');
    await expect(dialog).toContainText('Offline');
    await expect(dialog).toContainText('3 h');
    await expect(dialog).toContainText('m.patel');
    await expect(dialog.getByRole('region', { name: 'PC-ONE' })).toHaveCount(0);
  });
});
