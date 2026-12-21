import { expect, test } from '@playwright/test';
import { openStation } from './support/rackStation';

// A bench inside a rack whose model has storage compartments uses them as its tiers, like the storage inspector.
test('a rack bench arranges devices on the rack compartments and keeps the saved placement', async ({ page }) => {
  test.setTimeout(120_000);
  await openStation(page, { rackUnits: 42, shelf: true, model: true, permissions: ['dashboard.read', 'labs.change_bench'] });
  const saves: { items: { position: Record<string, number> }[] }[] = [];
  let layout = {
    bench_id: 501, version: 1, revision: 'r1',
    surfaces: [{
      level: 0, name: 'Equipment bay', width_mm: 483, depth_mm: 1080, height_mm: 90, origin_x_mm: 0, origin_y_mm: 0,
      source: 'storage_compartment', compartment_id: 'rack_bay',
    }],
    items: [{
      equipment_id: 901, assignment_id: 77, position: null as Record<string, number> | null,
      footprint_mm: { width: 180, depth: 360 }, height_mm: 350,
      dimensions_source: { value: 'category_typical', label: 'Typical for category' }, is_out_of_bounds: false,
    }],
    warnings: [], updated_at: null, updated_by: null, can_edit: true,
  };
  await page.route('**/api/labs/benches/501/layout', (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON();
      saves.push(body);
      layout = { ...layout, version: 2, revision: 'r2', items: layout.items.map((item) => ({ ...item, position: body.items[0].position })) };
    }
    return route.fulfill({ json: { data: layout } });
  });

  await page.getByRole('button', { name: '3D Rack' }).first().click();
  await page.getByTestId('rack-shelf').click();
  const canvas = page.locator('.dcim-bench-canvas');
  await expect(canvas).toHaveAttribute('data-bench-mode', 'rack-compartments');
  await expect(page.getByTestId('bench-rack-position')).toHaveText('Rack compartments · 1 tier from the rack model');
  await expect(page.locator('.dcim-bench-tiers')).toContainText('Equipment bay');
  await expect(page.locator('.dcim-bench-tiers')).toContainText('483 × 1080 mm');

  // The size and its source are shown, and the estimate is labelled as such.
  await page.getByRole('button', { name: 'Arrange', exact: true }).click();
  await page.getByRole('list', { name: 'Equipment' }).getByRole('button').first().click();
  await expect(page.locator('.dcim-bench-details')).toContainText('180 × 360 × 350 mm');
  await expect(page.locator('.dcim-size-estimated')).toContainText('Estimated');

  // Rotate and nudge with the keyboard, save, and reopen.
  await page.keyboard.press('r');
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Save layout' }).click();
  await expect.poll(() => saves.length).toBe(1);
  const saved = saves[0].items[0].position;
  expect(saved).toMatchObject({ level: 0, rotation_deg: 90 });

  await page.getByRole('button', { name: 'Back to room' }).click();
  await page.getByRole('button', { name: '3D Rack' }).first().click();
  await page.getByTestId('rack-shelf').click();
  await page.getByRole('list', { name: 'Equipment' }).getByRole('button').first().click();
  await expect(page.locator('.dcim-bench-details')).toContainText(`${saved.x_mm}, ${saved.y_mm} mm · 90°`);
});

// A rack with no rack height (a mobile test rack with trays and no rails) still draws its bench in the model's
// compartments, opened from the station panel since there is no 3D Rack without units.
test('a rack bench without rack units still uses the rack compartments', async ({ page }) => {
  test.setTimeout(120_000);
  await openStation(page, { rackUnits: null, shelf: true, model: true });
  const layout = {
    bench_id: 501, version: 1, revision: 'r1',
    surfaces: [{
      level: 0, name: 'Equipment bay', width_mm: 483, depth_mm: 1080, height_mm: 90, origin_x_mm: 0, origin_y_mm: 0,
      source: 'storage_compartment', compartment_id: 'rack_bay',
    }],
    items: [], warnings: [], updated_at: null, updated_by: null, can_edit: false,
  };
  await page.route('**/api/labs/benches/501/layout', (route) => route.fulfill({ json: { data: layout } }));

  await expect(page.getByRole('button', { name: '3D Rack' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Inspect', exact: true }).last().click();
  await expect(page.locator('.dcim-bench-canvas')).toHaveAttribute('data-bench-mode', 'rack-compartments');
  await expect(page.getByTestId('bench-rack-position')).toHaveText('Rack compartments · 1 tier from the rack model');
  await expect(page.locator('.dcim-bench-canvas')).toHaveAttribute('data-table-legs', 'false');
});
