import { expect, test, type Page } from '@playwright/test';
import { MOCK_EQUIPMENT_LIST, setupAuthenticatedSession } from './support/mocks';

// Set COPY_SCREENSHOT_DIR to save pictures of the filled form.
const SHOTS = process.env.COPY_SCREENSHOT_DIR;
const OPERATOR = ['dashboard.read', 'lab_operations.manage'];

const [first, second] = MOCK_EQUIPMENT_LIST.data;
const DETAILS: Record<number, Record<string, unknown>> = {
  201: {
    ...first, mac_address: '00:1A:2B:3C:4D:5E', log_label: 'LOG-201', details: 'Runs the ADAS rig',
    weight_kg: '12.50', dimensions: { width_mm: 200, length_mm: 450, height_mm: 430 }, warranty_end_date: '2028-03-01',
  },
  202: { ...second, details: '', weight_kg: null, dimensions: {}, warranty_end_date: null },
};

async function openComputing(page: Page) {
  const created: Record<string, unknown>[] = [];
  await setupAuthenticatedSession(page, { permissions: OPERATOR });
  await page.route(/\/api\/labs\/equipment\/20[12](\?.*)?$/, (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/').pop());
    return route.fulfill({ json: { data: DETAILS[id] } });
  });
  const options: Record<string, { id: number; sku: null; name: string }[]> = {
    kinds: [{ id: 10, sku: null, name: 'Workstation' }],
    types: [{ id: 20, sku: null, name: 'Tower PC' }],
    manufacturers: [{ id: 30, sku: null, name: 'Dell' }, { id: 31, sku: null, name: 'HP' }],
    'product-models': [{ id: 40, sku: null, name: 'Precision 7960' }, { id: 41, sku: null, name: 'Z8 Fury G5' }],
  };
  await page.route(/\/api\/labs\/equipment-(kinds|types|manufacturers|product-models)\/options/, (route) => {
    const key = /equipment-([a-z-]+)\/options/.exec(route.request().url())![1];
    return route.fulfill({ json: { data: options[key] } });
  });
  // Only an answer that was asked to include the copied unit's department and group names them.
  await page.route(/\/api\/labs\/(departments|groups)\/options/, (route) => {
    const url = new URL(route.request().url());
    const name = url.pathname.includes('departments') ? 'ADAS Validation' : 'HIL Core';
    return route.fulfill({ json: { data: url.searchParams.get('include_ids') === '1' ? [{ id: 1, sku: null, name }] : [] } });
  });
  await page.route(/\/api\/labs\/equipment$/, (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const body = route.request().postDataJSON() as Record<string, unknown>;
    created.push(body);
    return route.fulfill({ status: 201, json: { data: { ...first, id: 300, sku: body.sku, name: body.name } } });
  });
  await page.goto('/lab-equipment/computing');
  await expect(page.getByText('CMP-0041').first()).toBeVisible();
  return created;
}

const form = (page: Page) => page.getByRole('dialog', { name: 'New Computing device' });

async function copyFrom(page: Page, name: string) {
  await form(page).getByRole('combobox', { name: 'Copy from' }).click();
  await page.getByRole('option', { name }).click();
}

test('Duplicate fills the New form from the row and creates a separate unit', async ({ page }) => {
  const created = await openComputing(page);
  await page.getByRole('button', { name: 'More actions for CMP-0041' }).click();
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();

  const dialog = form(page);
  await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue('PC-ADAS-01');
  await expect(dialog.getByLabel('Details')).toHaveValue('Runs the ADAS rig');
  for (const label of ['SKU', 'Serial number', 'LOG label', 'MAC address', 'Hostname']) {
    await expect(dialog.getByLabel(label, { exact: true })).toHaveValue('');
  }
  await expect(dialog.getByText('ADAS Validation')).toBeVisible();
  await expect(dialog.getByText('HIL Core')).toBeVisible();
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/duplicate.png` });
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SHOTS}/duplicate-phone-dark.png` });
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  // The SKU is still required.
  await dialog.getByRole('button', { name: 'Create' }).click();
  expect(created).toEqual([]);
  await dialog.getByLabel('SKU', { exact: true }).fill('CMP-0099');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(dialog).toHaveCount(0);

  expect(created).toHaveLength(1);
  expect(created[0]).toMatchObject({
    sku: 'CMP-0099', name: 'PC-ADAS-01', kind_id: 10, type_id: 20, manufacturer_id: 30, product_model_id: 40,
    department_id: 1, group_id: 1, details: 'Runs the ADAS rig', weight_kg: '12.5', lifecycle_state: 'in_service',
    dimensions: { width_mm: 200, length_mm: 450, height_mm: 430 }, warranty_end_date: '2028-03-01',
  });
  for (const key of ['serial_number', 'log_label', 'computing', 'placement']) expect(created[0]).not.toHaveProperty(key);
});

test('Copy from keeps the typed SKU, and a second copy replaces the first', async ({ page }) => {
  const created = await openComputing(page);
  await page.getByRole('button', { name: 'New Computing device' }).first().click();
  const dialog = form(page);
  await dialog.getByLabel('SKU', { exact: true }).fill('CMP-0100');

  await copyFrom(page, 'PC-ADAS-01');
  await expect(dialog.getByLabel('Details')).toHaveValue('Runs the ADAS rig');
  await copyFrom(page, 'PC-ADAS-02');
  await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue('PC-ADAS-02');
  await expect(dialog.getByLabel('Details')).toHaveValue('');
  await expect(dialog.getByLabel('Weight (kg)')).toHaveValue('');
  await expect(dialog.getByLabel('SKU', { exact: true })).toHaveValue('CMP-0100');

  // A change made after the copy is what gets saved.
  await dialog.getByLabel('Name', { exact: true }).fill('PC-ADAS-03');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(dialog).toHaveCount(0);
  expect(created[0]).toMatchObject({ sku: 'CMP-0100', name: 'PC-ADAS-03', manufacturer_id: 31 });
  expect(created[0]).not.toHaveProperty('weight_kg', '12.5');

  // The next New form starts empty.
  await page.getByRole('button', { name: 'New Computing device' }).first().click();
  await expect(dialog.getByLabel('Name', { exact: true })).toHaveValue('');
});

test('a unit that cannot be read leaves the form usable and says so', async ({ page }) => {
  await openComputing(page);
  await page.route(/\/api\/labs\/equipment\/201(\?.*)?$/, (route) =>
    route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'Not found.' } } }));
  await page.getByRole('button', { name: 'More actions for CMP-0041' }).click();
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();
  await expect(page.getByText('Unable to copy this unit')).toBeVisible();
  await expect(form(page).getByRole('button', { name: 'Create' })).toBeEnabled();
});

test('reference data that arrives late does not undo a change made after the copy', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await openComputing(page);
  await page.route(/\/equipment\/reference-data\?category_id=/, async (route) => {
    await held;
    await route.fallback();
  });
  await page.reload();
  await page.getByRole('button', { name: 'More actions for CMP-0041' }).click();
  await page.getByRole('menuitem', { name: 'Duplicate' }).click();
  const name = form(page).getByLabel('Name', { exact: true });
  await expect(name).toHaveValue('PC-ADAS-01');
  await name.fill('Renamed');
  const arrived = page.waitForResponse(/\/equipment\/reference-data\?category_id=/);
  release();
  await arrived;
  await page.waitForTimeout(500);
  await expect(name).toHaveValue('Renamed');
});
