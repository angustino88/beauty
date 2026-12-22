import { expect, test, type Page } from '@playwright/test';
import { openStation } from './support/rackStation';

// Set DCIM_SCREENSHOT_DIR to save pictures of the size editor.
const SHOTS = process.env.DCIM_SCREENSHOT_DIR;
const OPERATOR = ['dashboard.read', 'lab_operations.manage', 'equipment.read'];

/** Answers PATCH and GET on one resource; `refuse` is the message of a 422. */
async function mockRecord(page: Page, url: RegExp, record: Record<string, unknown>) {
  const state = { patches: [] as unknown[], refuse: '' };
  await page.route(url, (route) => {
    if (route.request().method() === 'PATCH') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      state.patches.push(body);
      if (state.refuse) {
        return route.fulfill({
          status: 422,
          json: { error: { code: 'validation_error', message: 'Invalid', details: [{ field: 'width_mm', message: state.refuse }] } },
        });
      }
      Object.assign(record, body);
    }
    return route.fulfill({ json: { data: record } });
  });
  return state;
}

test('an operator records the real size of a rack and of a unit mounted in it', async ({ page }) => {
  test.setTimeout(90_000);
  await openStation(page, { rackUnits: 24, shelf: false, permissions: OPERATOR });
  const station = await mockRecord(page, /\/api\/labs\/stations\/1(\?.*)?$/, { id: 1, sku: 'STN-001', name: 'Test Station 001' });
  const unit = await mockRecord(page, /\/api\/labs\/equipment\/900(\?.*)?$/, { id: 900, sku: 'SRV-01', dimensions: {} });

  const section = page.getByRole('region', { name: 'Station size' });
  await expect(section).toContainText('600 × 1200 × 2000 mm');
  await section.getByRole('button', { name: 'Edit real size' }).click();
  const form = section.getByRole('form', { name: 'Real size of Test Station 001' });
  const save = form.getByRole('button', { name: 'Save size' });
  await expect(save).toBeDisabled();
  await form.getByLabel('Width (mm)').fill('0');
  await expect(form.getByRole('alert')).toContainText('between 1 and 20,000 mm');
  await expect(save).toBeDisabled();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/real-size-station.png` });

  // A size the server refuses stays in the form, with the server's reason.
  await form.getByLabel('Width (mm)').fill('800');
  station.refuse = 'The station would overlap STN-002.';
  await save.click();
  await expect(form.getByRole('alert')).toContainText('would overlap STN-002');
  await expect(form.getByLabel('Width (mm)')).toHaveValue('800');

  // Saving reloads the room, which is drawn from its own layout request.
  station.refuse = '';
  const reload = page.waitForRequest(/\/rooms\/1\/(layout|mapping)/);
  await save.click();
  await reload;
  await expect(form).toHaveCount(0);
  expect(station.patches.at(-1)).toEqual({ width_mm: 800, depth_mm: 1200, height_mm: 2000 });

  await page.locator('.dcim-sidebar').getByRole('button', { name: '3D Rack' }).first().click();
  const dialog = page.getByRole('dialog', { name: /Test Station 001/ });
  await dialog.getByLabel('Mounted unit').selectOption({ label: 'U10–11 · Compute Node 01 (front)' });
  await dialog.getByRole('button', { name: 'Edit real size' }).click();
  const unitForm = dialog.getByRole('form', { name: 'Real size of Compute Node 01' });
  await unitForm.getByLabel('Width (mm)').fill('482');
  await expect(unitForm.getByRole('alert')).toHaveText('Enter width and depth together.');
  await unitForm.getByLabel('Depth (mm)').fill('700');
  await unitForm.getByLabel('Height (mm)').fill('87.5');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/real-size-unit.png` });
  await unitForm.getByRole('button', { name: 'Save size' }).click();
  await expect(unitForm).toHaveCount(0);
  expect(unit.patches).toEqual([{ dimensions: { width_mm: 482, length_mm: 700, height_mm: 87.5 } }]);
});

test('people who only read the dashboard see the size but cannot edit it', async ({ page }) => {
  await openStation(page, { rackUnits: 24, shelf: false });
  await expect(page.getByRole('region', { name: 'Station size' })).toContainText('600 × 1200 × 2000 mm');
  await expect(page.getByRole('button', { name: 'Edit real size' })).toHaveCount(0);
});
