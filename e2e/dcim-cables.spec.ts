import { expect, test, type Page } from '@playwright/test';
import { openDataHall, topology } from './support/dataHall';

// Cables of a room in the Power tab: every cable is listed and can be edited, and nothing is deleted unasked.

interface SentRequest {
  method: string;
  path: string;
  body: Record<string, unknown> | null;
}

/** Opens the Power tab as someone who may edit; the mocked API stores label, port, rating and route changes. */
async function openPowerTab(page: Page, { failSaves = 0 } = {}) {
  await page.setViewportSize({ width: 1680, height: 1000 });
  const state = topology();
  state.data.can_edit = true;
  const sent: SentRequest[] = [];
  let failuresLeft = failSaves;
  await openDataHall(page, { getTopology: () => state });
  await page.route(/\/api\/labs\/(rooms\/\d+\/)?dcim-(links|nodes|topology\/actions)/, (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const body = request.postDataJSON() as SentRequest['body'];
    sent.push({ method: request.method(), path, body });
    if (request.method() === 'DELETE') {
      const id = Number(path.split('/').pop());
      state.data.links = state.data.links.filter((link) => link.id !== id);
      return route.fulfill({ status: 204 });
    }
    if (failuresLeft > 0) {
      failuresLeft -= 1;
      return route.fulfill({ status: 403, json: { type: 'about:blank', title: 'Forbidden', status: 403 } });
    }
    if (request.method() === 'PATCH') {
      const link = state.data.links.find((item) => path.endsWith(`/${item.id}`))!;
      Object.assign(link, body);
      return route.fulfill({ json: { data: link } });
    }
    return route.fulfill({ status: 201, json: { data: state.data.links[0] } });
  });
  await page.getByRole('tab', { name: 'Power' }).click({ timeout: 20_000 });
  await expect(page.getByText('CIRCUITS & CABLES (42)')).toBeVisible({ timeout: 20_000 });
  return sent;
}

test.beforeEach(() => test.setTimeout(120_000));

test('lists every cable with both ends', async ({ page }) => {
  await openPowerTab(page);
  await expect(page.getByRole('button', { name: /^Edit power #/ })).toHaveCount(42);
  await expect(page.getByText('UPS-A → PDU-A')).toBeVisible();
});

test('the mouse wheel reaches the end of the cable list', async ({ page }) => {
  await openPowerTab(page);
  const last = page.getByRole('button', { name: /^Edit power #/ }).last();
  await expect(last).not.toBeInViewport();
  await page.getByText('Facility nodes (10)').hover();
  await expect(async () => {
    await page.mouse.wheel(0, 3000);
    await expect(last).toBeInViewport({ timeout: 500 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByRole('tab', { name: 'Power' })).toBeInViewport();
});

test('edits ports, rating and route, sending only what changed', async ({ page }) => {
  const sent = await openPowerTab(page, { failSaves: 1 });
  await page.getByRole('button', { name: 'Edit power #1', exact: true }).click();
  const form = page.getByRole('form', { name: 'Edit cable' });
  await expect(form.getByLabel('From', { exact: true })).toHaveValue('node:1');
  await form.getByLabel('Label').fill('Main feeder A');
  await form.getByLabel('From port').fill('OUT-1');
  await form.getByLabel('Rating (kW)').fill('80');
  await form.getByRole('button', { name: 'Customize route' }).click();
  const height = form.getByLabel('Bend 1: Height (m)');
  await expect(height).not.toHaveValue('');

  // A route with a gap is refused in the form.
  await height.fill('');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form.getByRole('alert')).toContainText('Fill in all three numbers');
  expect(sent).toEqual([]);
  await height.fill('3');

  // The first save is refused by the server: the form keeps what was typed.
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Unable to save cable')).toBeVisible();
  await expect(form.getByLabel('From port')).toHaveValue('OUT-1');

  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit Main feeder A' })).toBeVisible();
  const { method, path, body } = sent[1];
  expect([method, path]).toEqual(['PATCH', '/api/labs/dcim-links/1']);
  expect(Object.keys(body!).sort()).toEqual(['label', 'rated_capacity_w', 'source_port', 'waypoints_mm']);
  expect(body).toMatchObject({ label: 'Main feeder A', rated_capacity_w: 80000, source_port: 'OUT-1' });
  expect((body!.waypoints_mm as number[][])[0]).toEqual([1000, 10500, 3000]);
});

test('adds a fiber cable with its ports and speed', async ({ page }) => {
  const sent = await openPowerTab(page);
  await page.getByRole('button', { name: 'Link', exact: true }).click();
  const form = page.getByRole('form', { name: 'Add cable' });
  await form.getByRole('button', { name: 'Connect circuit' }).click();
  await expect(form.getByText('Choose where the cable starts.')).toBeVisible();
  await expect(form.getByLabel('From', { exact: true })).toBeFocused();
  await form.getByLabel('Type').selectOption('fiber');
  await expect(form.getByLabel('Speed (Gbps)')).toHaveValue('100');
  await form.getByLabel('Speed (Gbps)').fill('400');
  await form.getByLabel('From', { exact: true }).selectOption('node:20');
  await form.getByLabel('To', { exact: true }).selectOption({ index: 1 });
  await form.getByLabel('To port').fill('Eth1/1');
  await form.getByRole('button', { name: 'Connect circuit' }).click();
  await expect(form).toHaveCount(0);
  expect(sent[0].body).toMatchObject({
    link_type: 'fiber',
    power_feed: 'none',
    source_node_id: 20,
    target_port: 'Eth1/1',
    bandwidth_gbps: '400.00',
    rated_capacity_w: null,
  });
});

test('asks before deleting a cable or equipment, and before rebuilding', async ({ page }) => {
  const sent = await openPowerTab(page);
  const dialog = page.getByRole('alertdialog').or(page.getByRole('dialog'));

  await page.getByRole('button', { name: 'Rebuild' }).click();
  await expect(dialog).toContainText('cables: 42');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: 'Delete PDU-A' }).click();
  await expect(dialog).toContainText('21 cables connected to it');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  expect(sent).toEqual([]);

  await page.getByRole('button', { name: 'Delete power #1', exact: true }).click();
  await expect(dialog).toContainText('UPS-A → PDU-A');
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('CIRCUITS & CABLES (41)')).toBeVisible();
  expect(sent.map(({ method, path }) => [method, path])).toEqual([['DELETE', '/api/labs/dcim-links/1']]);
});
