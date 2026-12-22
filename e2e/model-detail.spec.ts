import { expect, test, type Page } from '@playwright/test';
import { openStation, RACK_DETAIL_URL, RACK_ROOM_URL } from './support/rackStation';

// The close-up file of a backend model is loaded only where it is seen up close: the selected station and the
// inspectors. The room loads the light file.

function watchModels(page: Page) {
  const requested: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/e2e-models/')) requested.push(path);
  });
  return requested;
}

test.describe('close-up model files', () => {
  // Software WebGL is slow; two scenes at once make the load times flaky.
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(90_000);

  test('the room loads the light file, and selecting the station loads the close-up file', async ({ page }) => {
    const requested = watchModels(page);
    await openStation(page, { rackUnits: 42, shelf: false, model: true, select: false });

    await expect.poll(() => requested, { timeout: 45_000 }).toContain(RACK_ROOM_URL);
    // Give the scene time to settle: nothing has asked for the close-up file yet.
    await page.waitForTimeout(2000);
    expect(requested).not.toContain(RACK_DETAIL_URL);

    await page.locator('.dcim-station-card').filter({ hasText: 'Test Station 001' }).click();
    await expect(page.getByRole('region', { name: 'Station size' })).toBeVisible();
    await expect.poll(() => requested, { timeout: 45_000 }).toContain(RACK_DETAIL_URL);
  });

  test('the rack inspector loads the close-up file of the rack shell and drives its doors', async ({ page }) => {
    const requested = watchModels(page);
    await openStation(page, { rackUnits: 42, shelf: false, model: true });
    await page.getByRole('button', { name: '3D Rack' }).first().click();

    await expect.poll(() => requested, { timeout: 45_000 }).toContain(RACK_DETAIL_URL);
    const parts = page.getByRole('group', { name: 'Moving parts' });
    await expect(parts.getByRole('button', { name: /front door/ })).toBeVisible();
    await expect(parts.getByRole('button', { name: /rear door/ })).toBeVisible();

    // storage_spec v2: the shell's side panels lift off and go back.
    await parts.getByRole('button', { name: 'Remove left side panel' }).click();
    await expect(parts.getByRole('button', { name: 'Refit left side panel' })).toHaveAttribute('aria-pressed', 'true');
    await parts.getByRole('button', { name: 'Refit left side panel' }).click();
    await expect(parts.getByRole('button', { name: 'Remove left side panel' })).toHaveAttribute('aria-pressed', 'false');
    await expect(parts.getByRole('button', { name: 'Remove right side panel' })).toBeVisible();
  });
});
