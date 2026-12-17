import { expect, test } from '@playwright/test';
import { openStation, SHELF_UNIT } from './support/rackStation';

test('a rack-kind station with units shows the 3D Rack button and its shelf at its unit', async ({ page }) => {
  await openStation(page, { rackUnits: 42, shelf: true });

  const rackButton = page.getByRole('button', { name: '3D Rack' }).first();
  await expect(rackButton).toBeVisible();
  await expect(page.getByText('Rack size not set')).toHaveCount(0);

  // The sidebar elevation draws the shelf at its units, beside the mounted device.
  const front = page.getByLabel('Front of rack');
  const elevationShelf = front.getByRole('button', { name: `Shelf Shelf Bench 501 at U${SHELF_UNIT}` });
  await expect(elevationShelf).toBeVisible();

  // The rack inspector lists the shelf at the same unit.
  await rackButton.click();
  const inspectorShelf = page.getByTestId('rack-shelf');
  await expect(inspectorShelf).toHaveAttribute('data-shelf-unit', String(SHELF_UNIT));
  await expect(inspectorShelf).toContainText(`U${SHELF_UNIT}–${SHELF_UNIT + 1}`);

  // Opening the shelf shows the bench inside the rack: no table legs.
  await inspectorShelf.click();
  const canvas = page.locator('.dcim-bench-canvas');
  await expect(canvas).toHaveAttribute('data-bench-mode', 'rack');
  await expect(canvas).toHaveAttribute('data-shelf-unit', String(SHELF_UNIT));
  await expect(canvas).toHaveAttribute('data-table-legs', 'false');
  await expect(page.getByTestId('bench-rack-position')).toHaveText(`Rack shelf · U${SHELF_UNIT}–${SHELF_UNIT + 1} · front`);
});

test('a shelf with no position is shown at the lowest free units and says so', async ({ page }) => {
  await openStation(page, { rackUnits: 42, shelf: false });
  const shelf = page.getByLabel('Front of rack').getByRole('button', { name: 'Shelf Shelf Bench 501, position not set' });
  await expect(shelf).toBeVisible();
  await shelf.click();
  await expect(page.locator('.dcim-bench-canvas')).toHaveAttribute('data-shelf-unit', '1');
  await expect(page.getByTestId('bench-rack-position')).toHaveText('Rack shelf · Position not set · shown at U1–2');
});

test('a rack-kind station without units says the rack size is not set and hides 3D Rack', async ({ page }) => {
  await openStation(page, { rackUnits: null, shelf: false });
  await expect(page.getByText('Rack size not set').first()).toBeVisible();
  await expect(page.getByRole('button', { name: '3D Rack' })).toHaveCount(0);
  // A reader cannot edit the station, so there is no edit link.
  await expect(page.getByRole('link', { name: 'Set the rack size' })).toHaveCount(0);
});
