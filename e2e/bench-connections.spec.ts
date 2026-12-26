import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

// What is connected to what on a bench, the check against its setup, and the setups themselves.
// Set CONNECTIONS_SCREENSHOT_DIR to save pictures.
const SHOTS = process.env.CONNECTIONS_SCREENSHOT_DIR;
const shot = async (page: Page, name: string) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

const ref = (id: number, name: string) => ({ id, name });
const uref = (id: number, name: string) => ({ id, uid: `b-${id}`, name });
const placed = (id: number, at: { bench?: string; station?: string }) => ({
  id, target_type: { value: at.bench ? 'bench' : 'station', label: '' }, bench: at.bench ? uref(at.bench === 'BN-001' ? 1 : 2, at.bench) : null,
  station: at.station ? uref(9, at.station) : null, room: null, location_note: '', role: '', position: 0, storage_compartment: '', rack_unit: null,
  rack_unit_height: null, rack_face: null, mount_type: null, zero_u_side: null, depth_mm: null, shelf_offset_mm: null, placed_at: '2026-12-01T08:00:00Z',
});
const unit = (id: number, sku: string, name: string, category: string, kind: string, bench = 'BN-001', other: ReturnType<typeof ref>[] = []) => ({
  id, uid: `e-${id}`, sku, name, category: ref(900 + id, category), kind: ref(id, kind), placement: placed(id, { bench }), other_benches: other,
});
const UNITS = [
  unit(11, 'PC-014', 'Workstation 14', 'Computing', 'Workstation'),
  unit(12, 'DBG-007', 'Lauterbach PowerDebug', 'Debugging', 'Debugger'),
  unit(13, 'ECU-031', 'Radar ECU C2', 'Sample', 'ECU'),
  unit(14, 'OSC-002', 'Oscilloscope 4 GHz', 'Instrument', 'Oscilloscope'),
  unit(15, 'PSU-005', 'Bench supply 30 V', 'Power', 'Power supply', 'BN-002', [ref(2, 'BN-002')]),
];
const nameOf = (id: number) => { const found = UNITS.find((row) => row.id === id)!; return ref(found.id, found.name); };
const wire = (id: number, source: number, target: number, value: string, label: string, extra = {}) => ({
  id, source: nameOf(source), target: nameOf(target), connection_type: { value, label }, source_port: '', target_port: '', cable_label: '', note: '',
  connected_at: '2026-12-20T09:30:00Z', disconnected_at: null, end_reason: null, ...extra,
});
const item = (position: number, label: string, kind: string) => ({
  id: 50 + position, position, label, quantity: 1, is_optional: false, category: null, kind: ref(position + 1, kind), type: null, manufacturer: null, product_model: null, criteria: kind,
});
const needed = (id: number, source: number, target: number, value: string, label: string) => ({
  id, source_position: source, target_position: target, connection_type: { value, label }, is_optional: false,
});
const TEMPLATE = {
  id: 70, name: 'ECU flashing and debugging', description: 'One radar ECU with a debugger and its own supply.', bench_type: null, is_active: true,
  items: [item(0, 'PC', 'Workstation'), item(1, 'Debugger', 'Debugger'), item(2, 'ECU', 'ECU'), item(3, 'Power supply', 'Power supply')],
  connections: [needed(1, 0, 1, 'usb', 'USB'), needed(2, 1, 2, 'debug', 'Debug (JTAG/SWD)'), needed(3, 3, 2, 'power', 'DC power')],
  created_at: '2026-12-01T08:00:00Z', updated_at: '2026-12-20T08:00:00Z',
};
const BENCH = {
  id: 1, uid: 'b-1', sku: 'BN-001', name: 'BN-001', type: ref(1, 'HIL'), equipment_count: 4, setup_template: ref(70, TEMPLATE.name),
  lifecycle_status: { value: 'in_service', label: 'In service' }, condition: { value: 'operational', label: 'Operational' },
};

type Backend = { writes: { method: string; path: string; body: unknown }[]; wires: ReturnType<typeof wire>[] };

async function open(page: Page, options: { path?: string; permissions?: string[]; theme?: 'light' | 'dark'; poweredEcu?: boolean; hasLongPorts?: boolean } = {}): Promise<Backend> {
  const backend: Backend = {
    writes: [],
    wires: [wire(1, 11, 12, 'usb', 'USB', { source_port: 'USB 2' }), wire(2, 12, 13, 'debug', 'Debug (JTAG/SWD)', { cable_label: 'C-118' })],
  };
  if (options.poweredEcu) backend.wires.push(wire(3, 15, 13, 'power', 'DC power', { source_port: 'CH1' }));
  if (options.hasLongPorts) { backend.wires[0].target_port = 'Host port, rear side'; backend.wires[1].source_port = 'Whisker 1, front side'; }
  const units = () => UNITS.filter(({ id }) => id !== 15 || backend.wires.some(({ source }) => source.id === 15));
  const list = (data: unknown[]) => ({ json: { data, meta: { pagination: { count: data.length, page: 1, page_size: 25, next: null, previous: null } } } });
  await setupAuthenticatedSession(page, { permissions: options.permissions ?? ['dashboard.read', 'lab_operations.manage'], theme: options.theme });
  await page.route(/\/api\/labs\/(benches|equipment-connections|bench-setup-templates|equipment\/\d+|equipment-kinds)/, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const method = request.method();
    if (method !== 'GET') backend.writes.push({ method, path: pathname, body: request.postDataJSON() });
    if (pathname === '/api/labs/equipment-connections' && method === 'POST') {
      const body = request.postDataJSON() as { source_id: number; target_id: number; connection_type: string };
      const made = wire(99, body.source_id, body.target_id, body.connection_type, 'DC power');
      backend.wires.push(made);
      return route.fulfill({ status: 201, json: { data: made } });
    }
    if (pathname.endsWith('/actions/disconnect')) {
      const id = Number(pathname.split('/').at(-3));
      backend.wires = backend.wires.filter((row) => row.id !== id);
      return route.fulfill({ json: { data: wire(id, 11, 12, 'usb', 'USB', { disconnected_at: '2026-12-26T10:00:00Z' }) } });
    }
    if (pathname === '/api/labs/benches') return route.fulfill(list([BENCH]));
    if (pathname === '/api/labs/benches/1') return route.fulfill({ json: { data: BENCH } });
    if (pathname === '/api/labs/benches/1/connections') {
      return route.fulfill({ json: { data: { bench: ref(1, 'BN-001'), equipment: units(), connections: backend.wires, is_truncated: false } } });
    }
    if (pathname === '/api/labs/bench-setup-templates') {
      return method === 'POST' ? route.fulfill({ status: 201, json: { data: { ...TEMPLATE, id: 71 } } }) : route.fulfill(list([TEMPLATE]));
    }
    if (pathname === '/api/labs/bench-setup-templates/70/check') {
      const powered = backend.wires.some(({ connection_type }) => connection_type.value === 'power');
      const brief = (id: number) => { const row = UNITS.find((found) => found.id === id)!; return { id, sku: row.sku, name: row.name, kind: row.kind, product_model: null }; };
      const line = (position: number, on: number[], connected: number[] = [], ready: number[] = []) => ({
        item: TEMPLATE.items[position], status: ready.length ? 'available' : 'on_bench', missing: 0, on_bench: on.map(brief), connected: connected.map(brief),
        ready: ready.map(brief), ready_count: ready.length, with_problems: [], with_problems_count: 0,
      });
      return route.fulfill({ json: { data: {
        template: ref(70, TEMPLATE.name), bench: ref(1, 'BN-001'), is_ready: true, is_connected: powered,
        lines: [line(0, [11]), line(1, [12]), line(2, [13]), powered ? line(3, [], [15]) : line(3, [], [], [15])],
        connections: TEMPLATE.connections.map((connection) => {
          const isMissing = connection.id === 3 && !powered;
          return { connection, status: isMissing ? { value: 'missing', label: 'Missing' } : { value: 'present', label: 'Present' }, units_without: isMissing ? [brief(13)] : [] };
        }),
      } } });
    }
    if (pathname === '/api/labs/bench-setup-templates/70') return method === 'DELETE' ? route.fulfill({ status: 204 }) : route.fulfill({ json: { data: TEMPLATE } });
    if (pathname === '/api/labs/equipment-kinds/options') return route.fulfill(list([ref(1, 'Workstation'), ref(2, 'Debugger')]));
    return route.fulfill(list([]));
  });
  await page.goto(options.path ?? '/spaces/bench');
  return backend;
}

async function openConnections(page: Page) {
  await page.getByText('BN-001').first().click();
  // On a phone the tab bar first measures which tabs fit; a click during that is lost.
  const tab = page.getByRole('tab', { name: 'Connections' });
  await expect(async () => {
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 500 });
  }).toPass();
}

test('long port names on both sides of a unit do not run into each other', async ({ page }) => {
  await open(page, { hasLongPorts: true });
  await openConnections(page);
  const left = await page.getByRole('button', { name: 'USB: DBG-007 from PC-014' }).boundingBox();
  const right = await page.getByRole('button', { name: 'Debug: DBG-007 to ECU-031' }).boundingBox();
  expect(left!.y).toBe(right!.y);
  expect(left!.x + left!.width).toBeLessThanOrEqual(right!.x);
});

test('shows what is connected on a bench, also a shared supply from another bench', async ({ page }) => {
  await open(page, { poweredEcu: true });
  await openConnections(page);
  await expect(page.getByText('3 connections between 4 units')).toBeVisible();
  const diagram = page.getByRole('region', { name: 'What is connected on this bench' });
  await expect(diagram.getByRole('button', { name: /^PSU-005/ })).toBeVisible();
  await expect(page.getByText('Setup complete')).toBeVisible();
  await shot(page, 'bench-diagram');

  // Selecting a unit shows its own connections only.
  await diagram.getByRole('button', { name: /^DBG-007/ }).click();
  await expect(page.getByRole('list', { name: 'Connections of DBG-007' }).getByRole('listitem')).toHaveCount(2);
  await diagram.getByRole('button', { name: /^PSU-005/ }).click();
  const selected = page.getByRole('region', { name: 'Selected unit PSU-005' });
  await expect(selected).toContainText('Power supply · Stands at BN-002');
  await shot(page, 'bench-unit-selected');
  await expect(diagram.getByRole('button', { name: 'Connect OSC-002' })).toBeVisible();
  // So does selecting a pin of one connection.
  await diagram.getByRole('button', { name: 'USB: PC-014 to DBG-007' }).click();
  await expect(page.getByRole('list', { name: 'Selected connection' }).getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await expect(page.getByRole('region', { name: 'Selected connection' })).toHaveCount(0);
  // The whole chain fits next to the page: nothing to scroll sideways.
  expect(await page.getByRole('group', { name: 'Connection diagram' }).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('the diagram zooms, and opens larger', async ({ page }) => {
  await open(page, { poweredEcu: true });
  await openConnections(page);
  const zoom = page.getByRole('group', { name: 'Zoom' });
  await expect(zoom.getByRole('button', { name: 'Fit to width' })).toHaveText('100%');
  await zoom.getByRole('button', { name: 'Zoom in' }).click();
  await expect(zoom.getByRole('button', { name: 'Fit to width' })).toHaveText('115%');
  await zoom.getByRole('button', { name: 'Fit to width' }).click();
  await expect(zoom.getByRole('button', { name: 'Fit to width' })).toHaveText('100%');
  await zoom.getByRole('button', { name: 'Open larger' }).click();
  const large = page.getByRole('dialog', { name: 'Connections of BN-001' });
  await large.getByRole('button', { name: 'Debug: DBG-007 to ECU-031' }).click();
  await expect(large.getByRole('region', { name: 'Selected connection' })).toContainText('ECU-031');
  await shot(page, 'bench-diagram-large');
});

test('disconnects a unit after asking', async ({ page }) => {
  const backend = await open(page);
  await openConnections(page);
  await page.getByRole('radio', { name: 'List' }).click();
  const list = page.getByRole('list', { name: 'Connections', exact: true });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await list.getByRole('listitem').first().getByRole('button', { name: /Disconnect/ }).click();
  expect(backend.writes).toEqual([]);
  await page.getByRole('button', { name: 'Disconnect', exact: true }).last().click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  expect(backend.writes.map(({ path }) => path)).toEqual(['/api/labs/equipment-connections/1/actions/disconnect']);
});

test('the setup check names the missing connection and starts it', async ({ page }) => {
  await open(page);
  await openConnections(page);
  const check = page.getByRole('region', { name: 'Setup check' });
  await expect(check.getByText('1 connection missing')).toBeVisible();
  await expect(check).toContainText('Not connected: ECU-031');
  await expect(check.getByRole('progressbar', { name: 'Setup progress' })).toHaveAttribute('aria-valuenow', '5');
  // The diagram shows where it belongs, and starts it too.
  await shot(page, 'bench-diagram-missing');
  await page.getByRole('button', { name: 'Add missing connection DC power: Power supply to ECU-031', exact: true }).click();
  await expect(page.getByRole('dialog', { name: /connection/i }).getByRole('radio', { name: 'DC power' })).toBeChecked();
  await expect(page.getByRole('dialog', { name: /connection/i }).getByRole('group', { name: 'Vehicle and network' }).getByRole('radio')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await check.scrollIntoViewIfNeeded();
  await shot(page, 'bench-setup-check');
  await check.getByRole('button', { name: 'Connect Power supply → ECU' }).click();
  const dialog = page.getByRole('dialog', { name: /connection/i });
  await expect(dialog).toContainText('ECU-031');
  await shot(page, 'connection-dialog');
});

test('a setup is created with its units and connections', async ({ page }) => {
  const backend = await open(page, { path: '/spaces/bench-setups' });
  const cards = page.getByRole('list', { name: 'Setup templates' });
  await expect(cards.getByRole('listitem').filter({ hasText: TEMPLATE.name })).toHaveCount(1);
  await expect(cards.getByRole('img', { name: new RegExp(`^Diagram of ${TEMPLATE.name}: .*\\(USB\\)`) })).toBeVisible();
  await shot(page, 'bench-setups');
  await page.getByRole('button', { name: 'New template' }).click();
  const dialog = page.getByRole('dialog', { name: 'New setup template' });
  await dialog.getByRole('button', { name: 'Create template' }).click();
  await expect(dialog.getByText('Give the template a name.')).toBeVisible();
  expect(backend.writes).toEqual([]);

  await dialog.getByLabel('Name', { exact: true }).fill('Debug pair');
  await dialog.getByRole('button', { name: 'Add unit line' }).click();
  for (const [index, kind] of ['Workstation', 'Debugger'].entries()) {
    await dialog.getByRole('group', { name: `Unit line ${index + 1}` }).getByRole('combobox', { name: 'Kind' }).click();
    await page.getByRole('option', { name: kind }).last().click();
  }
  await dialog.getByRole('button', { name: 'Add connection' }).click();
  const row = dialog.getByRole('group', { name: 'Connection 1' });
  for (const [box, choice] of [['Connection 1 from', '1. Workstation'], ['Connection 1 to', '2. Debugger'], ['Connection 1 type', 'USB']]) {
    await row.getByRole('combobox', { name: box }).click();
    await page.getByRole('option', { name: choice }).last().click();
  }
  await expect(dialog.getByRole('img', { name: 'Diagram of this template: Workstation to Debugger (USB)' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Create template' }).click();
  await expect(dialog).toBeHidden();
  expect(backend.writes[0].body).toMatchObject({
    name: 'Debug pair',
    items: [{ kind_id: 1, quantity: 1 }, { kind_id: 2, quantity: 1 }],
    connections: [{ source_position: 0, target_position: 1, connection_type: 'usb', is_optional: false }],
  });
});

test('editing a setup shows its lines and connections', async ({ page }) => {
  await open(page, { path: '/spaces/bench-setups' });
  await page.getByRole('button', { name: `Edit ${TEMPLATE.name}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit setup template' });
  await expect(dialog.getByRole('group', { name: /^Unit line/ })).toHaveCount(4);
  await expect(dialog.getByRole('group', { name: /^Connection \d/ })).toHaveCount(3);
  await shot(page, 'bench-setup-editor');
});

const report = (isDryRun: boolean) => ({
  is_dry_run: isDryRun, is_valid: true, template_version: '2.3', mode: { value: 'create', label: 'Create new' },
  summary: { created: 1, updated: 0, existing: 2, error_count: 0, warning_count: 1 },
  sheets: [{ key: 'connections', name: 'Connections', rows: 3, created: 1, updated: 0, existing: 2, failed: 0, ignored_columns: [] }],
  problems: [{
    sheet: 'Connections', row: 6, column: 'From Port', severity: { value: 'warning', label: 'Warning' }, code: 'adds_connection',
    message: 'These units already have a USB connection (USB 2 to port not named); this row adds another one. To change a port, edit the connection in the app instead.',
  }],
  unknown_sheets: [],
});

test('an administrator imports connections from Excel, and the diagram shows them', async ({ page }) => {
  const backend = await open(page, { permissions: ['dashboard.read', 'lab_operations.manage', 'workbook.import'] });
  await page.route(/\/api\/labs\/workbook-imports\/actions\/(check|apply)/, (route) => {
    const isDryRun = route.request().url().endsWith('/check');
    if (!isDryRun) backend.wires.push(wire(3, 15, 13, 'power', 'DC power', { source_port: 'CH1' }));
    return route.fulfill({ json: { data: report(isDryRun) } });
  });
  await openConnections(page);
  await expect(page.getByText('2 connections between 3 units')).toBeVisible();
  await page.getByRole('tabpanel', { name: 'Connections' }).getByRole('button', { name: 'Excel import / export' }).click();
  await expect(page.getByText('One workbook for spaces, equipment and their connections')).toBeVisible();
  await shot(page, 'excel-start');
  await page.locator('input[type="file"]').setInputFiles({ name: 'connections.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('PK') });
  await expect(page.getByText('Ready: 1 new')).toBeVisible();
  await expect(page.getByRole('row', { name: /Connections 3 1 2 0/ })).toBeVisible();
  await shot(page, 'excel-check');
  await page.getByRole('button', { name: 'Import 1 row' }).click();
  await expect(page.getByText('Saved: 1 new')).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).last().click();
  await expect(page.getByText('3 connections between 4 units')).toBeVisible();
  await shot(page, 'excel-tab');
});

test('the Excel import fits a phone in dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, { permissions: ['dashboard.read', 'lab_operations.manage', 'workbook.import'], theme: 'dark' });
  await openConnections(page);
  const button = page.getByRole('tabpanel', { name: 'Connections' }).getByRole('button', { name: 'Excel import / export' });
  await button.scrollIntoViewIfNeeded();
  await shot(page, 'excel-phone-tab');
  await button.click();
  await expect(page.getByText('One workbook for spaces, equipment and their connections')).toBeVisible();
  const [dialog, mode] = await Promise.all([
    page.getByRole('dialog', { name: 'Excel import and export' }).boundingBox(),
    page.getByText('Update existing', { exact: true }).last().boundingBox(),
  ]);
  expect(mode!.x + mode!.width).toBeLessThanOrEqual(dialog!.x + dialog!.width);
  await expect(page.getByRole('dialog', { name: 'Excel import and export' })).toHaveCSS('opacity', '1');
  await shot(page, 'excel-phone');
});

test('only an administrator is offered the Excel import', async ({ page }) => {
  await open(page);
  await openConnections(page);
  await expect(page.getByRole('button', { name: 'Add connection' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Excel import / export' })).toHaveCount(0);
});

test('a member sees neither the connections nor the setups', async ({ page }) => {
  await open(page, { permissions: ['dashboard.read'], path: '/spaces/bench-setups' });
  await expect(page.getByRole('heading', { name: 'Setup templates' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Setup templates' })).toHaveCount(0);
});

test('fits a phone, and starts with the list', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, { poweredEcu: true, theme: 'dark' });
  await openConnections(page);
  await expect(page.getByRole('list', { name: 'Connections', exact: true }).getByRole('listitem')).toHaveCount(3);
  await shot(page, 'phone-dark-list');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('a unit shows its connections, and a move names the ones it ends', async ({ page }) => {
  await open(page);
  const at = (id: number) => UNITS.find((row) => row.id === id)!;
  const seen = (row: ReturnType<typeof wire>, other: number) => ({ ...row, source: { id: 201, name: 'PC-ADAS-01' }, connected_equipment: at(other) });
  const active = seen(wire(1, 11, 12, 'usb', 'USB'), 12);
  const ended = seen(wire(2, 11, 13, 'ethernet', 'Ethernet', {
    disconnected_at: '2026-12-22T10:00:00Z', end_reason: { value: 'unit_moved', label: 'A unit moved' },
  }), 13);
  await page.route(/\/api\/labs\/equipment\/201\/connections/, (route) => {
    const rows = route.request().url().includes('include_ended=true') ? [active, ended] : [active];
    return route.fulfill({ json: { data: rows, meta: { pagination: { count: rows.length, page: 1, page_size: 10, next: null, previous: null } } } });
  });
  await page.goto('/lab-equipment/computing');
  await page.getByRole('button', { name: 'More actions for CMP-0041' }).click();
  await page.getByRole('menuitem', { name: 'Change placement' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Moving this unit to another place ends 1 connection')).toBeVisible();
  await expect(dialog.getByText(/Connected to DBG-007/)).toBeVisible();
  await shot(page, 'move-warning');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.getByText('PC-ADAS-01').first().click();
  const section = page.getByRole('region', { name: 'Connections', exact: true });
  await expect(section.getByRole('listitem')).toHaveCount(1);
  await section.getByText('Show ended').click();
  await expect(section.getByRole('listitem')).toHaveCount(2);
  await expect(section).toContainText('A unit moved');
  await section.scrollIntoViewIfNeeded();
  await shot(page, 'unit-connections');
});
