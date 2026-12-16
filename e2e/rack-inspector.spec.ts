import { expect, test, type Page } from '@playwright/test';
import { openDataHall } from './support/dataHall';

// Set DCIM_SCREENSHOT_DIR to save the PR screenshots of the rack inspector.
const SHOTS = process.env.DCIM_SCREENSHOT_DIR;

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  // Let the camera, doors and rails settle before the picture.
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

test.describe('rack inspector', () => {
  test.setTimeout(120_000);
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1680, height: 1000 });
    await openDataHall(page);
    await page.getByRole('searchbox', { name: /Search/ }).fill('B07');
    await page.getByRole('searchbox', { name: /Search/ }).press('Enter');
    await page.locator('.dcim-sidebar').getByRole('button', { name: '3D Rack' }).first().click();
  });

  test('draws the real rack size and flags a station height that differs', async ({ page }) => {
    const dialog = page.getByRole('dialog', { name: /Rack B07/ });
    await expect(dialog.getByTestId('rack-size')).toContainText('600 × 1200 mm · 42U · 2047 mm tall');
    await expect(dialog.getByRole('note')).toHaveText(
      "Station height is 2000 mm, but a 42U rack is 2047 mm. Drawn at the rack's own size.",
    );
    await shot(page, '01-rack-doors-open');
    await dialog.getByRole('button', { name: 'Rear', exact: true }).click();
    await shot(page, '05-rack-rear-view');
  });

  test('doors and slide rails follow the rack rules and say why a move is blocked', async ({ page }) => {
    const dialog = page.getByRole('dialog', { name: /Rack B07/ });
    const parts = dialog.getByRole('group', { name: 'Moving parts' });
    const status = parts.getByRole('status');

    await dialog.getByLabel('Mounted unit').selectOption({ label: 'U2–3 · Compute node 1 (front)' });
    await parts.getByRole('button', { name: 'Slide Compute node 1 out' }).click();
    await expect(parts.getByRole('button', { name: 'Slide Compute node 1 in' })).toHaveAttribute('aria-pressed', 'true');
    await shot(page, '02-rack-rail-extended');

    // A door can't close in front of a device that is out.
    await parts.getByRole('button', { name: 'Close front door' }).click();
    await expect(status).toHaveText('Slide Compute node 1 back in before closing the front door.');
    await expect(parts.getByRole('button', { name: 'Close front door' })).toHaveAttribute('aria-pressed', 'true');
    await shot(page, '03-rack-blocked-move');

    await parts.getByRole('button', { name: 'Slide Compute node 1 in' }).click();
    await parts.getByRole('button', { name: 'Close front door' }).click();
    await expect(parts.getByRole('button', { name: 'Open front door' })).toHaveAttribute('aria-pressed', 'false');
    await expect(status).toHaveText('');

    // A device can't slide out behind the closed door.
    await parts.getByRole('button', { name: 'Slide Compute node 1 out' }).click();
    await expect(status).toHaveText('Open the front door first.');
    await shot(page, '04-rack-door-closed');
  });
});
