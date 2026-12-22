import { expect, test, type Page } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

const PERMISSIONS = ['dashboard.read', 'lab_operations.manage', 'workbook.import'];
const track = (key: string, status = 'not_started', steps: string[] = []) => ({
  track_key: { value: key }, status: { value: status }, completed_steps: steps, rules_acknowledged_at: null, completed_at: null,
});
const TRACKS = [track('member_v1', 'in_progress', ['workspace']), track('coord_v1'), track('admin_v1')];

async function open(page: Page, path = '/get-started') {
  await setupAuthenticatedSession(page, { permissions: PERMISSIONS });
  const posted: string[] = [];
  await page.route('**/api/users/me/onboarding**', (route) => {
    if (route.request().method() === 'POST') posted.push(new URL(route.request().url()).pathname.split('/tracks/')[1]);
    return route.fulfill({ json: { data: { is_new_user: false, tracks: TRACKS } } });
  });
  await page.goto(path);
  return posted;
}

test('a server error shows Retry instead of empty progress', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: PERMISSIONS });
  let fail = true;
  await page.route('**/api/users/me/onboarding', (route) => fail
    ? route.fulfill({ status: 500, json: { error: { message: 'boom' } } })
    : route.fulfill({ json: { data: { is_new_user: false, tracks: TRACKS } } }));
  await page.goto('/get-started');
  await expect(page.getByText('Your guide progress could not be loaded')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Lab member guide' })).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('heading', { name: 'Lab member guide' })).toBeVisible();
});

test('a phone tour points at the bottom dock and shows its card quickly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.getByRole('button', { name: 'Replay Find your way around' }).click();
  await expect(page.getByRole('heading', { name: 'Every page lives in Menu' })).toBeVisible({ timeout: 2_000 });
  await expect(page.getByRole('dialog')).toHaveCSS('opacity', '1', { timeout: 2_000 });
  // The card must not cover the dock button it points at.
  await expect.poll(async () => {
    const card = await page.getByRole('dialog').boundingBox();
    const menu = await page.locator('[data-tour="dock-menu"]').boundingBox();
    return Boolean(card && menu && card.y + card.height <= menu.y);
  }).toBe(true);
});

test('the workbook import step points at its button', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Start Lab data and device profiles' }).click();
  await expect(page.getByRole('heading', { name: 'Import the lab workbook' })).toBeVisible();
  await expect(page.locator('[data-tour="workbook-import"]')).toHaveCount(1);
});

test('keyboard focus stays in the tour and Alt+Left does not step back', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Start Read live bench status' }).click();
  const card = page.getByRole('dialog');
  await expect(card).toContainText('1 of 4');
  await page.keyboard.press('ArrowRight');
  await expect(card).toContainText('2 of 4');
  await page.keyboard.press('Alt+ArrowLeft');
  await page.waitForTimeout(500);
  await expect(card).toContainText('2 of 4');
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
  }
});

test('progress kept in the browser is sent to the server once', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('labmango:onboarding:v1:7', JSON.stringify({
      member_v1: { status: 'in_progress', completedSteps: ['workspace', 'dashboard'], rulesAcknowledgedAt: null, completedAt: null },
    }));
  });
  const posted = await open(page);
  await expect.poll(() => posted).toEqual(['member_v1/actions/complete-step']);
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem('labmango:onboarding:v1:7'))).toBeNull();
});
