import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

async function violations(page: Page) {
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  return scan.violations.map((violation) => `${violation.id}: ${violation.nodes[0].target}`);
}

test('the booking calendar scrolls with the keyboard, also without bookings', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: ['bench_booking.manage_own'] });
  await page.goto('/booking-calendar');
  const firstDay = page.locator('.fc-timegrid-col[tabindex="0"]');
  await expect(firstDay).toHaveCount(1, { timeout: 15_000 });

  const scroller = page.locator('.fc-scroller-liquid-absolute').first();
  await firstDay.focus();
  await page.keyboard.press('Control+Home');
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(0);
  await page.keyboard.press('PageDown');
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await violations(page)).toEqual([]);

  // The next week mounts new day cells.
  await page.getByRole('button', { name: 'Next date range' }).click();
  await expect(firstDay).toHaveCount(1);
});

test('a 3D model is chosen with the keyboard and its sliders have names', async ({ page }) => {
  await setupAuthenticatedSession(page);
  const asset = (id: number, name: string) => ({
    id, name, source_url: '', license: '', rotation: 0, surface: 1, size: 2048, usage_count: 0, version: 1,
    url: `/e2e-models/${id}.glb`, sha256: `${id}`,
  });
  const data = [asset(1, 'First rack'), asset(2, 'Second rack')];
  await page.route('**/visual-model-assets**', (route) => route.fulfill({ json: { data, meta: { pagination: { count: 2 } } } }));
  await page.goto('/spaces/3d-models');

  const second = page.getByRole('button', { name: 'Second rack' });
  await second.focus();
  await page.keyboard.press('Enter');
  await expect(second).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('slider', { name: 'Facing rotation in degrees' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Work surface in percent of height' })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
