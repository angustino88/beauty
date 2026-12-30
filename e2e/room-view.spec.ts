import { expect, test, type Page } from '@playwright/test';
import { openDataHall } from './support/dataHall';

// Set DCIM_SCREENSHOT_DIR to save the PR screenshots of the data hall view.
const SHOTS = process.env.DCIM_SCREENSHOT_DIR;

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  // Let the camera glide and the scene settle before the picture.
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

test.describe('data hall view', () => {
  test.setTimeout(120_000);
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1680, height: 1000 });
    await openDataHall(page);
  });

  test('the room panel shows layers, capacity and redundancy from the API', async ({ page }) => {
    const panel = page.getByRole('complementary', { name: 'Room layers, capacity and alarms' });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('switch', { name: /Cooling units/ })).toBeChecked();
    await expect(panel.getByRole('switch', { name: /Walls & doors/ })).toBeDisabled();
    // Status beacons count only the stations that report monitoring data, and can be switched off.
    const beacons = panel.getByRole('switch', { name: /Status beacons/ });
    await expect(beacons).toBeChecked();
    await expect(beacons).toHaveAccessibleName(/^Status beacons \d+$/);
    await panel.getByText('Status beacons', { exact: true }).click();
    await expect(beacons).not.toBeChecked();
    await panel.getByText('Status beacons', { exact: true }).click();
    await expect(beacons).toBeChecked();
    await expect(panel.getByRole('meter', { name: /IT power · live/ })).toBeVisible();
    await expect(panel.getByRole('meter', { name: /Cooling/ })).toHaveAttribute('aria-valuenow', /^\d/);
    await expect(panel.getByText('2N healthy · 20 dual-fed')).toBeVisible();
    // The placement review warning shows above its rack.
    await expect(page.locator('.dcim-finding-marker.is-warning')).toContainText('Rear clearance', { timeout: 20_000 });
    await shot(page, '01-data-hall-3d');

    await page.getByRole('radio', { name: 'Heat', exact: true }).click();
    await expect(page.getByLabel('Temperature scale')).toContainText('ASHRAE recommended 18–27 °C');
    await shot(page, '02-inlet-temperature');

    await page.locator('.dcim-view-tabs').getByRole('button', { name: 'Plan' }).click();
    await shot(page, '03-plan-view-tiles');
  });

  test('Labels hides every label in the room, placement findings included', async ({ page }) => {
    const marker = page.locator('.dcim-finding-marker.is-warning');
    await expect(marker).toContainText('Rear clearance', { timeout: 20_000 });
    await expect(page.locator('.dcim-station-label').first()).toBeVisible();
    const labels = page.getByRole('button', { name: 'Labels', exact: true });
    await labels.click();
    await expect(labels).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.dcim-station-label')).toHaveCount(0);
    await expect(page.locator('.dcim-finding-marker')).toHaveCount(0);
    await shot(page, '06-labels-off');
    await page.keyboard.press('l');
    await expect(marker).toContainText('Rear clearance');
  });

  test('the room tour walks at eye height from the door to each station', async ({ page }) => {
    await page.getByRole('button', { name: 'Room tour' }).click();
    const tour = page.getByRole('region', { name: 'Room tour' });
    await expect(tour.getByRole('heading', { name: 'Room overview' })).toBeVisible();
    await expect(tour).toContainText('Drag to look around · W A S D or arrow keys to walk');
    await shot(page, '07-walk-entrance');
    await tour.getByRole('button', { name: /Next/ }).click();
    await expect(tour.getByRole('heading')).not.toHaveText('Room overview');
    await shot(page, '08-walk-first-stop');
    // A walks left on the tour instead of toggling the airflow layer.
    const airflow = page.getByRole('button', { name: /Airflow/ });
    await page.keyboard.down('a');
    await page.waitForTimeout(300);
    await page.keyboard.up('a');
    await expect(airflow).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Escape');
    await expect(tour).toBeHidden();
  });

  test('failing feed A keeps every dual-fed rack on feed B', async ({ page }) => {
    await page.getByRole('button', { name: 'Fail feed A' }).click();
    await expect(page.getByRole('button', { name: 'Fail feed A' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('status').filter({ hasText: 'Every station stays powered on feed B.' })).toBeVisible();
    await shot(page, '04-feed-a-failure');
  });
});

test('a dashboard reader sees the alert levels and room values the server worked out', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1680, height: 1000 });
  await openDataHall(page, { criticalRack: 'Rack A05' });
  // The browser's own limits call 24.6 °C healthy; this lab's threshold does not.
  await expect(page.getByTitle('Inspect critical alerts')).toHaveText(/1\s*Crit/, { timeout: 20_000 });
  await expect(page.getByTitle('Filter healthy stations')).toHaveText(/19\s*OK/);
  await expect(page.getByText('23.4', { exact: false }).first()).toBeVisible();
  // A critical rack keeps its label where there is no room for all.
  await expect(page.locator('.dcim-station-label').filter({ hasText: 'Rack A05' })).toBeVisible({ timeout: 30_000 });
});

test('searching a floor tile waits for placement review and opens the rack', async ({ page }) => {
  test.setTimeout(120_000);
  const { promise, resolve } = Promise.withResolvers<void>();
  await openDataHall(page, { placementReviewReady: promise });
  // Rack A01 stands at x 4200 mm, y 3000 mm: column 7 (AH), row 5 (06).
  await page.getByRole('searchbox', { name: /Search/ }).fill('AH06');
  await page.getByRole('searchbox', { name: /Search/ }).press('Enter');
  resolve();
  await expect(page.locator('.dcim-sidebar').getByRole('heading', { name: 'Rack A01' })).toBeVisible();

  await page.getByRole('searchbox', { name: /Search/ }).fill('B07');
  await page.getByRole('searchbox', { name: /Search/ }).press('Enter');
  await expect(page.locator('.dcim-feed-card')).toContainText('If feed A fails, feed B carries 7.6 kW (95% of 8.0 kW).');
  await shot(page, '05-rack-feed-split');
});

test.describe('data hall with recorded walls and floor tiles', () => {
  test.setTimeout(120_000);

  test('walls, tile kinds and the floor rating come from the room', async ({ page }) => {
    await page.setViewportSize({ width: 1680, height: 1000 });
    await openDataHall(page, { withPlan: true });
    const panel = page.getByRole('complementary', { name: 'Room layers, capacity and alarms' });
    const walls = panel.getByRole('switch', { name: /Walls & doors/ });
    // The layout arrives after the room list; software WebGL makes the first frame slow.
    await expect(walls).toBeEnabled({ timeout: 20_000 });
    await expect(walls).toBeChecked();
    await expect(walls).toHaveAccessibleName('Walls & doors 4');
    await expect(panel.locator('label.dcim-layer').filter({ hasText: 'Walls & doors' })).toHaveAttribute(
      'title',
      '4 walls · 1 doors · 1 windows · 1 columns',
    );
    await expect(panel.getByRole('switch', { name: /Raised floor/ })).toHaveAccessibleName('Raised floor · 600 mm tiles 21');
    await expect(panel.getByTestId('room-floor-load')).toHaveText(/^peak \d+\.\d kN\/m² of 12\.0 kN\/m² rated$/);
    await expect(panel.getByText('3.20 m')).toBeVisible();
    await shot(page, '06-room-walls-and-tiles');

    await panel.locator('label.dcim-layer').filter({ hasText: 'Walls & doors' }).click();
    await expect(walls).not.toBeChecked();
  });
});

test.describe('overlay replay', () => {
  test.setTimeout(120_000);

  test('the heat overlay replays the last 24 hours from the telemetry history', async ({ page }) => {
    await page.setViewportSize({ width: 1680, height: 1000 });
    await openDataHall(page);
    await page.getByRole('radio', { name: 'Heat', exact: true }).click();
    const legend = page.getByLabel('Temperature scale');
    const historyRequest = page.waitForRequest(
      (request) => request.url().includes('/telemetry/targets/room/7/history') && request.url().includes('resolution=1h'),
    );
    await legend.getByRole('button', { name: '24 h replay' }).click();
    const request = await historyRequest;
    expect(new URL(request.url()).searchParams.get('metrics')).toBe('temperature_c');
    expect(new URL(request.url()).searchParams.get('include_descendants')).toBe('true');

    const slider = legend.getByRole('slider', { name: 'Replay hour' });
    await expect(slider).toHaveAttribute('max', '23', { timeout: 20_000 });
    await expect(slider).toHaveValue('23');
    await expect(legend).toContainText('20 of 20 stations reporting');
    await slider.fill('12');
    await expect(slider).toHaveValue('12');
    await shot(page, '07-heat-replay');

    await legend.getByRole('button', { name: 'Live' }).click();
    await expect(slider).toHaveCount(0);
  });
});

test('on a phone the map starts uncovered and the tools stay on one row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDataHall(page);
  const toolbar = page.getByRole('toolbar', { name: 'Map controls' });
  await expect(toolbar).toBeVisible({ timeout: 20_000 });
  expect((await toolbar.boundingBox())!.height).toBeLessThan(60);

  const show = page.getByRole('button', { name: 'Show sidebar' });
  await expect(show).toBeVisible();
  await show.click();
  await expect(page.locator('.dcim-station-card').first()).toBeVisible();
});
