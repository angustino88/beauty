import { expect, test } from '@playwright/test';
import { openDataHall } from './support/dataHall';
import { expectReadableLabels } from './support/labels';
import { openStation } from './support/rackStation';

// The label toggles hide every name tag, the selected item's included: selection keeps its outline.

test('Device labels off hides the selected device tag in the bench inspector', async ({ page }) => {
  test.setTimeout(120_000);
  await openStation(page, { rackUnits: 42, shelf: true, model: true });
  await page.getByRole('button', { name: '3D Rack' }).first().click();
  await page.getByTestId('rack-shelf').click();

  const tags = page.locator('.dcim-device-tag');
  const toggle = page.getByRole('button', { name: 'Device labels' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('list', { name: 'Equipment' }).getByRole('button').first().click();
  await expect(tags).toHaveCount(0);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(tags).toHaveCount(1);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(tags).toHaveCount(0);
});

test('Labels off hides the selected station label in the room view', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1680, height: 1000 });
  await openDataHall(page);

  const stationLabels = page.locator('.dcim-station-label');
  const infraBadges = page.locator('.dcim-infra-badge');
  const toggle = page.getByRole('button', { name: /^Labels/ });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  // From this far the twenty racks have no room for twenty labels: those that show can all be read.
  await expect(stationLabels.first()).toBeVisible({ timeout: 20_000 });
  await expectReadableLabels(page);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(stationLabels).toHaveCount(0);
  await expect(infraBadges).toHaveCount(0);

  const search = page.getByPlaceholder(/Search stations/);
  await search.fill('Rack A01');
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: 'Rack A01' }).first()).toBeVisible();
  await expect(stationLabels).toHaveCount(0);

  // Back on: the focused station's label returns (the others are dimmed by the focus).
  await toggle.click();
  await expect(stationLabels).toHaveCount(1);
  await expect(stationLabels).toContainText('Rack A01');
});
