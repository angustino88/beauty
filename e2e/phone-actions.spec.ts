// On a phone the page clips what does not fit, so a button that runs past the edge cannot be reached by scrolling.
import { expect, test } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

test.use({ viewport: { width: 360, height: 800 } });

for (const { path, action } of [
  { path: '/expenses', action: 'New expense' },
  { path: '/requisitions', action: 'New requisition' },
  { path: '/spaces/3d-models', action: 'Upload a model' },
]) {
  test(`${path}: "${action}" fits on a phone screen`, async ({ page }) => {
    await setupAuthenticatedSession(page, { permissions: ['lab_operations.manage', 'finance.manage', 'procurement.request'] });
    await page.goto(path);
    const button = page.getByRole('button', { name: action }).first();
    await expect(button).toBeVisible({ timeout: 15_000 });
    const box = await button.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  });
}
