import { expect, test } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

// The kind belongs to the station type: the Edit station form shows it under Station Type and saves it on the type.
test('edit station sets the station type kind and rack height', async ({ page }) => {
  await setupAuthenticatedSession(page);
  const station = {
    id: 1, sku: 'LAB-ST-001', name: 'Test Station 001', label: 'S001', orientation_degrees: 0,
    type: { id: 3, name: 'LAB-STT-001 42U Test Rack' }, kind: { value: 'generic', label: 'Other / unspecified' },
    room: null, room_id: null, slot: null, lifecycle_status: { value: 'in_service', label: 'In service' },
  };
  let stationType = {
    id: 3, name: 'LAB-STT-001 42U Test Rack', kind: { value: 'generic', label: 'Other / unspecified' },
    default_rack_units: null as number | null,
  };
  const writes: { url: string; body: Record<string, unknown> }[] = [];
  await page.route('**/api/labs/station**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === 'PATCH') writes.push({ url: path, body: request.postDataJSON() });
    if (path.endsWith('/api/labs/station-types/3')) {
      if (request.method() === 'PATCH') {
        const body = request.postDataJSON();
        stationType = { ...stationType, kind: { value: body.kind, label: body.kind }, default_rack_units: body.default_rack_units };
      }
      return route.fulfill({ json: { data: stationType } });
    }
    if (path.endsWith('/api/labs/station-types/options')) {
      return route.fulfill({ json: { data: [{ id: 3, sku: null, name: stationType.name }] } });
    }
    if (path.endsWith('/api/labs/stations/1')) return route.fulfill({ json: { data: station } });
    if (path.endsWith('/api/labs/stations')) {
      return route.fulfill({ json: { data: [station], meta: { pagination: { count: 1, page: 1, page_size: 20, next: null, previous: null } } } });
    }
    return route.fallback();
  });

  await page.goto('/spaces/station', { waitUntil: 'domcontentloaded' });
  await page.getByRole('row', { name: /Test Station 001/ }).getByRole('button', { name: /edit/i }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Edit station' });
  const kind = dialog.getByLabel('Kind', { exact: true });
  // The kind follows the chosen type.
  await expect(dialog.getByText('Other / unspecified', { exact: true })).toBeVisible();

  await kind.click();
  await page.locator('.lm-ui-select-item-option[title="Rack"]').click();
  await dialog.getByLabel('Rack units (U)').fill('42');
  await dialog.getByRole('button', { name: 'Save changes' }).click();

  await expect.poll(() => writes.map((write) => write.url)).toEqual(['/api/labs/station-types/3', '/api/labs/stations/1']);
  expect(writes[0].body).toEqual({ kind: 'rack', default_rack_units: 42 });
  expect(writes[1].body).not.toHaveProperty('type_kind');
});
