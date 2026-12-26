import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { openStation } from './support/rackStation';

const SHOTS = process.env.DCIM_SCREENSHOT_DIR;

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const CANDIDATES = [
  { id: 950, name: 'Storage Array 02', sku: 'STO-02', power_draw_w: 600, weight_kg: 28, dimensions: { width_mm: 480, length_mm: 710.5, height_mm: 88 } },
  { id: 951, name: 'Metered PDU 03', sku: 'PDU-03', power_draw_w: null, weight_kg: 4 },
];

async function openEditor(page: Page) {
  const backend = await openStation(page, {
    rackUnits: 42,
    shelf: true,
    permissions: ['dashboard.read', 'lab_operations.manage'],
    candidates: CANDIDATES,
  });
  await page.getByRole('button', { name: '3D Rack' }).first().click();
  const dialog = page.getByRole('dialog', { name: /Test Station 001/ });
  await dialog.getByRole('button', { name: 'Edit rack' }).click();
  const editor = dialog.getByRole('region', { name: 'Edit rack' });
  await expect(editor).toBeVisible();
  return { backend, dialog, editor };
}

test.describe('rack editor', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(120_000);
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1680, height: 1000 });
  });

  test('checks a placement live, mounts with its mount type, and undoes it', async ({ page }) => {
    const { backend, editor } = await openEditor(page);
    const check = editor.getByRole('status', { name: 'Placement check' });

    await editor.getByLabel('Unit to place').selectOption({ label: 'Storage Array 02' });
    await editor.getByLabel('Height in units').fill('2');
    // U11 is taken by the compute node (U10–11), on this face.
    await editor.getByLabel('Bottom unit').fill('11');
    await expect(check).toContainText('Compute Node 01');
    await expect(editor.getByRole('button', { name: 'Mount at U11' })).toBeDisabled();

    // The shelf takes U20–21 on both faces.
    await editor.getByLabel('Face').selectOption('rear');
    await editor.getByLabel('Bottom unit').fill('21');
    await expect(check).toContainText('Shelf Bench 501');

    await editor.getByLabel('Face').selectOption('front');
    await editor.getByLabel('Bottom unit').fill('30');
    await editor.getByLabel('Depth in millimetres').fill('750');
    // A heavy unit high up is allowed, with a warning.
    await expect(check).toContainText(/kg/);
    await shot(page, '06-rack-editor-check');
    await editor.getByRole('button', { name: 'Mount at U30' }).click();

    await expect.poll(() => backend.calls.length).toBe(1);
    expect(backend.calls[0]).toMatchObject({
      method: 'PUT',
      equipmentId: 950,
      body: { station_id: 1, rack_unit: 30, rack_unit_height: 2, rack_face: 'front', mount_type: 'rails', depth_mm: 750 },
    });
    await expect(editor.locator('td[data-u="31"][data-face="front"]')).toContainText('Storage Array 02');

    const undo = editor.getByRole('button', { name: /^Undo: / });
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect.poll(() => backend.calls.at(-1)?.method).toBe('DELETE');
    await expect(editor.locator('td[data-u="31"][data-face="front"]')).not.toContainText('Storage Array 02');
  });

  test('starts from the recorded depth of each unit and never carries it to the next', async ({ page }) => {
    const { editor } = await openEditor(page);
    const unit = editor.getByLabel('Unit to place');
    const depth = editor.getByLabel('Depth in millimetres');

    await unit.selectOption({ label: 'Storage Array 02' });
    await expect(depth).toHaveValue('711');
    // This one has no recorded size.
    await unit.selectOption({ label: 'Metered PDU 03' });
    await expect(depth).toHaveValue('');
    await unit.selectOption({ label: 'Storage Array 02' });
    await expect(depth).toHaveValue('711');
  });

  test('mounts a 0U unit in a side channel without taking rack units', async ({ page }) => {
    const { backend, editor, dialog } = await openEditor(page);
    await editor.getByLabel('Unit to place').selectOption({ label: 'Metered PDU 03' });
    await editor.getByLabel('Mount type').selectOption('zero_u');
    await editor.getByLabel('Side channel').selectOption('right');
    await editor.getByLabel('Height in units').fill('20');
    // 0U units do not clash with the compute node's units.
    await editor.getByLabel('Bottom unit').fill('5');
    await editor.getByRole('button', { name: 'Mount at U5' }).click();
    await expect.poll(() => backend.calls.length).toBe(1);
    expect(backend.calls[0].body).toMatchObject({ mount_type: 'zero_u', zero_u_side: 'right', rack_unit: 5, rack_unit_height: 20 });

    await dialog.getByLabel('Mounted unit').selectOption({ label: 'U5–24 · Metered PDU 03 (front)' });
    await expect(dialog.locator('.dcim-rack-dialog-meta')).toContainText('0U side channel (right)');
    await shot(page, '07-rack-editor-zero-u');
  });

  test('drags a mounted unit onto the ladder and says whether it fits', async ({ page }) => {
    const { backend, editor } = await openEditor(page);
    const status = editor.getByTestId('rack-drop-status');
    const chip = editor.locator('.dcim-rack-chip.is-mounted', { hasText: 'Compute Node 01' });

    // The dialog scrolls: bring the source and target rows on screen together before each drag.
    // Onto the shelf: refused, and nothing is sent.
    await editor.locator('td[data-u="16"][data-face="front"]').scrollIntoViewIfNeeded();
    await chip.dragTo(editor.locator('td[data-u="20"][data-face="front"]'));
    await expect(status).toContainText('U20 front: ');
    await expect(status).toContainText('Shelf Bench 501');
    expect(backend.calls).toHaveLength(0);

    await editor.locator('td[data-u="4"][data-face="rear"]').scrollIntoViewIfNeeded();
    await chip.dragTo(editor.locator('td[data-u="4"][data-face="rear"]'));
    await expect.poll(() => backend.calls.length).toBe(1);
    expect(backend.calls[0]).toMatchObject({ method: 'PUT', equipmentId: 900, body: { rack_unit: 4, rack_face: 'rear' } });
    await expect(editor.locator('td[data-u="5"][data-face="rear"]')).toContainText('Compute Node 01');
    await expect(status).toHaveText('');
  });

  test('exports the rack elevation as SVG', async ({ page }) => {
    const { dialog } = await openEditor(page);
    const download = page.waitForEvent('download');
    await dialog.getByTestId('rack-export-svg').click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('Test_Station_001-elevation.svg');
    const svg = await readFile((await file.path()) ?? '', 'utf8');
    expect(svg).toContain('<svg');
    expect(svg).toContain('Compute Node 01');
    expect(svg).toContain('Shelf Bench 501');
  });
});
