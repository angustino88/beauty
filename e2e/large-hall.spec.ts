import { expect, test, type Page } from '@playwright/test';
import { drawnFrames, lastFrameCost, recordFrameCost, type FrameCost } from './support/drawCalls';
import { expectReadableLabels } from './support/labels';
import { HOT_RACK, LARGE_HALL_STATIONS, openLargeHall } from './support/largeHall';

// The hall has no cables, so it is drawn only when something changes.

/** Waits until the room draws no more frames: the models are in, the camera rests and the shadows are done. */
async function waitUntilStill(page: Page) {
  let frames = -1;
  await expect
    .poll(async () => {
      const before = frames;
      frames = await drawnFrames(page);
      return frames === before;
    }, { timeout: 60_000, intervals: [2500] })
    .toBe(true);
}

/** What one frame costs while nothing but the camera moves. */
async function cameraFrameCost(page: Page): Promise<FrameCost> {
  await waitUntilStill(page);
  const view = page.locator('canvas').first();
  await view.hover({ position: { x: 20, y: 400 } });
  await page.mouse.wheel(0, 20);
  await waitUntilStill(page);
  return (await lastFrameCost(page)) as FrameCost;
}

async function openHall(page: Page) {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem('dcim:quality', 'standard'));
  await recordFrameCost(page);
  await openLargeHall(page);
  await expect(page.locator('.dcim-station-label').first()).toBeVisible({ timeout: 90_000 });
}

test('a hall of 400 racks is drawn in few calls, with labels that can be read', async ({ page }) => {
  await openHall(page);

  // One draw call per rack part would be about 69,000. A new part that is not shared adds 400 or more at once.
  const cost = await cameraFrameCost(page);
  expect(cost.drawCalls).toBeLessThan(400);
  expect(cost.triangles).toBeLessThan(1_500_000);

  await expectReadableLabels(page);
  const labels = page.locator('.dcim-station-label');
  expect(await labels.count()).toBeGreaterThan(10);
  expect(await labels.count()).toBeLessThan(LARGE_HALL_STATIONS / 4);
  // The one rack with a warning keeps its label among the racks around it.
  await expect(labels.filter({ hasText: HOT_RACK })).toBeVisible();

  // The racks are drawn together but each one still takes its own click.
  const hot = await labels.filter({ hasText: HOT_RACK }).boundingBox();
  if (!hot) throw new Error('no label');
  // A label takes clicks too, and another one may be just below.
  await page.keyboard.press('l');
  await expect(labels).toHaveCount(0);
  await page.mouse.click(hot.x + hot.width / 2, hot.y + hot.height + 6);
  await expect(page.getByRole('heading', { name: /^Rack [A-T]\d\d$/ }).first()).toBeVisible();
});

test('a still hall draws nothing until something changes, and then shows it', async ({ page }) => {
  await openHall(page);
  const plain = await cameraFrameCost(page);

  // The heat map, its columns and the X-ray shells each add to the picture.
  await page.getByRole('radio', { name: 'Heat', exact: true }).click();
  await waitUntilStill(page);
  const heat = (await lastFrameCost(page)) as FrameCost;
  expect(heat.drawCalls).toBeGreaterThan(plain.drawCalls);
  await page.getByRole('button', { name: 'X-ray', exact: true }).click();
  await waitUntilStill(page);
  expect((await lastFrameCost(page))?.drawCalls).toBeGreaterThan(heat.drawCalls);
});
