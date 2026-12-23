import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { setupSites } from './support/sites';

test('the map leads from a building in trouble to its room', async ({ page }) => {
  await setupSites(page);
  await page.goto('/dashboard/map');
  const panel = page.getByRole('complementary', { name: 'Buildings' });

  // Worst first; the building without coordinates and the room without a building are listed, not hidden.
  await expect(panel.locator('.site-card-head a')).toHaveText(['HCM-DC1', 'HAN-LAB', 'HCM-LAB2', 'STR-HQ', 'Annex East']);
  await expect(panel.getByRole('heading', { name: 'Not on the map' })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Mobile lab' })).toHaveAttribute('href', '/dashboard/3d/99-mobile-lab');
  await expect(panel.getByText('1 room critical, 1 room with a warning', { exact: false })).toBeVisible();

  // Zoomed out, Vietnam's three buildings share a pin; picking it zooms in until Hanoi stands alone.
  await page.getByRole('button', { name: 'Zoom out' }).click();
  await page.getByRole('button', { name: /^Vietnam · 3 buildings, critical/ }).click();
  await expect(panel.getByRole('heading', { name: 'Vietnam · 3 buildings' })).toBeVisible();
  await expect(panel.locator('.site-card')).toHaveCount(3);
  await expect(page.getByRole('button', { name: /^HAN-LAB, warning/ })).toBeVisible();
  await page.getByRole('button', { name: /^Ho Chi Minh City · 2 buildings/ }).click();
  await expect(panel.locator('.site-card')).toHaveCount(2);

  await panel.getByRole('link', { name: 'HCM-DC1' }).click();
  await expect(page).toHaveURL(/\/dashboard\/map\/buildings\/1$/);
  const floors = page.getByRole('group', { name: 'Floors' });
  await expect(floors.getByRole('button')).toHaveText([/Level 3/, /Level 2/, /Level 1/, /Basement 1/]);
  // Opens on the floor with the critical room.
  await expect(floors.getByRole('button', { name: /Level 2/ })).toHaveAttribute('aria-pressed', 'true');
  await floors.getByRole('button', { name: /Basement 1/ }).click();
  await expect(page.getByRole('link', { name: 'Chiller plant' })).toBeVisible();
  await page.goBack(); // floors replace each other in the history, so back leaves the building
  await expect(page).toHaveURL(/\/dashboard\/map$/);

  await page.goto('/dashboard/map/buildings/1');
  await expect(page.getByRole('link', { name: 'Data Hall 01' })).toHaveAttribute('href', '/dashboard/3d/21-data-hall-01');
  await page.locator('.site-floor-room').filter({ hasText: 'Open UPS room' }).locator('[data-face="top"]').click();
  await expect(page).toHaveURL(/\/dashboard\/3d\/23-ups-room$/);
  // And back up from the room to its floor.
  await page.getByRole('link', { name: 'HCM-DC1 / Level 2' }).click();
  await expect(page).toHaveURL(/\/dashboard\/map\/buildings\/1\?room=23$/);
  await expect(floors.getByRole('button', { name: /Level 2/ })).toHaveAttribute('aria-pressed', 'true');
});

test('zoom, drag and reset move the map', async ({ page }) => {
  await setupSites(page);
  await page.goto('/dashboard/map');
  const pin = page.getByRole('button', { name: /^STR-HQ/ });
  await expect(pin).toBeVisible();
  const position = async () => (await pin.locator('.site-pin-dot').boundingBox())!;
  const reset = page.getByRole('button', { name: 'Show all buildings' });
  await expect(reset).toBeDisabled();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(reset).toBeEnabled();
  await reset.click();
  await page.waitForTimeout(900); // the jump's animation
  const start = await position();

  await page.mouse.move(600, 700);
  await page.mouse.wheel(0, -600);
  await expect(reset).toBeEnabled();
  const zoomed = await position();
  expect(Math.abs(zoomed.x - start.x)).toBeGreaterThan(20);
  await page.mouse.down();
  await page.mouse.move(640, 730, { steps: 4 });
  await page.mouse.up();
  const dragged = await position();
  expect(dragged.x - zoomed.x).toBeCloseTo(40, 0);
  expect(dragged.y - zoomed.y).toBeCloseTo(30, 0);
});

test('the map is painted, in the world view and close up', async ({ page }) => {
  await setupSites(page);
  const tiles: string[] = [];
  page.on('request', (request) => { if (/\/tile-/.test(request.url())) tiles.push(request.url()); });
  await page.goto('/dashboard/map');
  const canvas = page.locator('.site-map-canvas');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  const colours = () => canvas.evaluate((element: HTMLCanvasElement) => {
    const { data } = element.getContext('2d')!.getImageData(0, 0, element.width, element.height);
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    return seen.size;
  });
  expect(await colours()).toBeGreaterThan(50);
  expect(tiles).toEqual([]); // the detail is loaded only where someone looks closely
  await page.getByRole('button', { name: 'Show HCM-DC1 on the map' }).click();
  await expect.poll(() => tiles.length).toBeGreaterThan(0);
  expect(tiles.length).toBeLessThanOrEqual(6);
  await expect(page.locator('.site-map-scale')).toContainText('100 km');
  await expect.poll(colours).toBeGreaterThan(50);
});

test('a coordinator places a building; others cannot', async ({ page }) => {
  const saved = await setupSites(page, ['dashboard.read', 'reference_data.import']);
  await page.goto('/dashboard/map');
  await page.getByRole('button', { name: 'Place Annex East' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Latitude, longitude').fill('16.05');
  await dialog.getByRole('button', { name: 'Save location' }).click();
  await expect(dialog.getByText('Enter two numbers such as 10.7769, 106.7009.')).toBeVisible();
  expect(saved).toEqual([]);
  await dialog.getByLabel('Latitude, longitude').fill('16.0544, 108.2022');
  await dialog.getByRole('button', { name: 'Save location' }).click();
  await expect(dialog).toBeHidden();
  expect(saved).toEqual([
    { id: 5, body: { coordinates: { latitude: 16.0544, longitude: 108.2022 } } }, // not the untouched time zone and address
  ]);
  await expect(page.getByRole('button', { name: 'Show Annex East on the map' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Not on the map' })).toBeHidden();
});

test('saving a location keeps what a colleague changed meanwhile', async ({ page }) => {
  const saved = await setupSites(page, ['dashboard.read', 'reference_data.import']);
  await page.goto('/dashboard/map');
  await page.getByRole('button', { name: 'Edit location of STR-HQ' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Address')).toHaveValue('12 Example Street');
  await dialog.getByLabel('Latitude, longitude').fill('48.7, 9.2');
  await dialog.getByRole('button', { name: 'Save location' }).click();
  await expect(dialog).toBeHidden();
  expect(saved).toEqual([{ id: 4, body: { coordinates: { latitude: 48.7, longitude: 9.2 } } }]);

  await page.getByRole('button', { name: 'Edit location of HAN-LAB' }).click();
  await dialog.getByLabel('Time zone').fill('Ho Chi Minh');
  await expect(page.locator('.lm-ui-select-item-option')).toHaveText([/^Asia\/Ho Chi Minh/]);
});

test('a pin outside the frame cannot drag the map along', async ({ page }) => {
  await setupSites(page);
  await page.goto('/dashboard/map');
  const pin = page.getByRole('button', { name: /^STR-HQ/ });
  await page.getByRole('button', { name: 'Show HCM-DC1 on the map' }).click();
  await expect(pin).toHaveAttribute('tabindex', '-1');
  await pin.focus();
  expect(await page.locator('.site-map').evaluate((map) => [map.scrollLeft, map.scrollTop])).toEqual([0, 0]);
});

test('a reader sees no edit buttons, and a wrong address says so', async ({ page }) => {
  await setupSites(page);
  await page.goto('/dashboard/map');
  await expect(page.getByRole('link', { name: 'HCM-DC1' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Edit location|Place / })).toHaveCount(0);
  await page.goto('/dashboard/map/buildings/404');
  await expect(page.getByText('This building does not exist')).toBeVisible();
});

test('both pages work from the keyboard and pass the accessibility scan', async ({ page }) => {
  await setupSites(page);
  for (const path of ['/dashboard/map', '/dashboard/map/buildings/1']) {
    await page.goto(path);
    await expect(page.locator('.site-card').first()).toBeVisible();
    await page.waitForTimeout(500); // let the opening animation finish, or its faded colours are scanned
    const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(scan.violations.map((violation) => `${violation.id}: ${violation.nodes[0].target}`)).toEqual([]);
  }
  await page.goto('/dashboard/map');
  await page.getByRole('button', { name: /^STR-HQ/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.site-card[data-selected="true"]')).toContainText('STR-HQ');
});

test('links from before room ids still open the right room', async ({ page }) => {
  await setupSites(page);
  await page.goto('/dashboard/3d/ups-room');
  await expect(page.getByLabel('Select room')).toHaveValue('23');
  await page.goto('/dashboard/3d/22'); // an old link to the room named "22"
  await expect(page.getByLabel('Select room')).toHaveValue('100');
  await page.goto('/dashboard/3d?room=22'); // telemetry alerts give an id
  await expect(page.getByLabel('Select room')).toHaveValue('22');
});
