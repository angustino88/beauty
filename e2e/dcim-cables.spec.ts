import { expect as baseExpect, test, type Page } from '@playwright/test';
import { openDataHall, topology } from './support/dataHall';

// Cables of a room in the Power tab: every cable is listed and can be edited, and nothing is deleted unasked.

// Without a graphics card, as in CI, the 3D scene keeps the page busy and a click can take many seconds. Only the last
// test needs the scene; the others run without WebGL.
const expect = baseExpect.configure({ timeout: 20_000 });

interface SentRequest {
  method: string;
  path: string;
  body: Record<string, unknown> | null;
}

/** Opens the Power tab as someone who may edit; the mocked API stores label, port, rating and route changes. */
type Topology = ReturnType<typeof topology>['data'];

async function openPowerTab(
  page: Page,
  { failSaves = 0, setup }: { failSaves?: number; setup?: (data: Topology) => void } = {},
) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : getContext.apply(this, [type, ...rest] as never);
    } as typeof getContext;
  });
  await page.setViewportSize({ width: 1680, height: 1000 });
  const state = topology();
  state.data.can_edit = true;
  setup?.(state.data);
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
    const choice = (value: unknown) => ({ value: String(value), label: String(value) });
    const link = {
      ...state.data.links[0],
      ...body,
      id: 900 + sent.length,
      link_type: choice(body?.link_type),
      power_feed: choice(body?.power_feed),
      pathway: choice(body?.pathway),
    };
    state.data.links = [...state.data.links, link];
    return route.fulfill({ status: 201, json: { data: link } });
  });
  await page.getByRole('tab', { name: 'Power' }).click({ timeout: 20_000 });
  await expect(page.getByText(`CIRCUITS & CABLES (${state.data.links.length})`)).toBeVisible({ timeout: 20_000 });
  return sent;
}

/** Where the UPS-A to PDU-A cable rises from UPS-A, in the opening view at 1680 x 1000. */
const FEEDER_A = { x: 496, y: 448 };

/** The side of rack row B in the same view. */
const RACK = { x: 740, y: 490 };

test.beforeEach(() => test.setTimeout(60_000));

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

test('finds a cable by words and by feed', async ({ page }) => {
  await openPowerTab(page);
  const rows = page.getByRole('button', { name: /^Edit power #/ });
  await page.getByLabel('Search cables').fill('rack a01');
  await expect(rows).toHaveCount(2);
  await expect(page.getByText('CIRCUITS & CABLES (2 of 42)')).toBeVisible();
  await page.getByLabel('Search cables').fill('rack b');
  await expect(rows).toHaveCount(20);
  await page.getByLabel('Filter cables by feed').selectOption('feed_b');
  await expect(rows).toHaveCount(10);
  await page.getByLabel('Search cables').fill('nothing like this');
  await expect(page.getByText('No cable matches these filters.')).toBeVisible();
});

test('shows load against rating and lists the cables close to their limit', async ({ page }) => {
  await openPowerTab(page, {
    setup: (data) => {
      for (const link of data.links) Object.assign(link, { rated_capacity_w: link.id < 100 ? 200_000 : 1_900 });
    },
  });
  await expect(page.getByText(/^47\.\d \/ 200 kW · 24%$/).first()).toBeVisible();
  const high = page.getByRole('button', { name: /above 80% of rating/ });
  const count = Number((await high.innerText()).match(/\d+/)![0]);
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(42);
  await high.click();
  await expect(page.getByRole('button', { name: /^Edit power #/ })).toHaveCount(count);
});

test('adds the missing feeds of a rack, and retries only the one that failed', async ({ page }) => {
  // Rack A01 (100) has no feed and rack A02 (101) has only A.
  const sent = await openPowerTab(page, {
    setup: (data) => {
      data.links = data.links.filter((link) => ![100, 101, 103].includes(link.id));
    },
  });
  await page.getByRole('button', { name: 'Add missing feeds' }).click();
  const form = page.getByRole('form', { name: 'Add missing feeds' });
  await expect(form.getByLabel(/^Rack/)).toHaveValue('100');
  await expect(form.getByLabel('Feed A from')).toHaveValue('3');
  await expect(form.getByLabel('Feed B from')).toHaveValue('4');
  await expect(form.getByLabel('Rating of each (kW)')).toHaveValue('8');

  // B is refused once.
  let refuse = true;
  await page.route('**/api/labs/rooms/*/dcim-links', (route) => {
    if (refuse && route.request().postDataJSON().power_feed === 'feed_b') {
      refuse = false;
      return route.fulfill({ status: 403, json: { type: 'about:blank', title: 'Forbidden', status: 403 } });
    }
    return route.fallback();
  });
  await form.getByRole('button', { name: 'Add A and B feeds' }).click();
  await expect(page.getByText('Unable to create cable link')).toBeVisible();
  await form.getByRole('button', { name: 'Add B feed' }).click();

  // On to the next rack that misses a feed; the form closes after the last one.
  await expect(form.getByLabel(/^Rack/)).toHaveValue('101');
  await expect(form.getByLabel('Feed A from')).toHaveCount(0);
  await form.getByRole('button', { name: 'Add B feed' }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByText('All dual-corded')).toBeVisible();
  expect(sent.map(({ body }) => [body!.power_feed, body!.source_node_id, body!.target_station_id])).toEqual([
    ['feed_a', 3, 100],
    ['feed_b', 4, 100],
    ['feed_b', 4, 101],
  ]);
});

test('a row marks its cable, and a second click clears it', async ({ page }) => {
  await openPowerTab(page);
  const picked = page.locator('.dcim-cable-row button[aria-pressed="true"]');
  await page.getByRole('button', { name: /^power #2 / }).click();
  await expect(picked).toHaveCount(1);
  await page.getByRole('button', { name: /^power #2 / }).click();
  await expect(picked).toHaveCount(0);
});

test('a cable picked in the 3D view is marked in the list, and a click in the scene keeps an open form', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1680, height: 1000 });
  const state = topology();
  state.data.can_edit = true;
  await openDataHall(page, { getTopology: () => state });
  await page.getByRole('button', { name: /^Labels/ }).click({ timeout: 60_000 });

  const picked = page.locator('.dcim-cable-row button[aria-pressed="true"]');
  await expect(async () => {
    await page.mouse.click(FEEDER_A.x, FEEDER_A.y);
    await expect(picked).toContainText('UPS-A → PDU-A', { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await expect(picked).toBeInViewport();

  await page.getByRole('button', { name: 'Edit power #1', exact: true }).click({ timeout: 60_000 });
  const form = page.getByRole('form', { name: 'Edit cable' });
  await expect(form).toBeVisible();
  await page.mouse.click(RACK.x, RACK.y);
  await expect(form).toBeVisible();
});
