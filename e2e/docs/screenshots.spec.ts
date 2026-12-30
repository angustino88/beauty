// Regenerates the documentation screenshots from the mocked backend (no real API or data needed):
//   npm run build && npm run docs:screenshots
// Output goes to docs/screenshots/. Commit the changed images together with the UI change they show.
import { test, type Page } from '@playwright/test';
import { MEMBER_KEYS, mockKeyApi, setupAuthenticatedSession, type KeyMock } from '../support/mocks';
import { EDITOR, setupSites } from '../support/sites';

const OUT = 'docs/screenshots';
const themes = ['light', 'dark'] as const;

async function shoot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400); // let entrance animations settle
  await page.screenshot({ path: `${OUT}/${name}.png`, animations: 'disabled' });
}

for (const theme of themes) {
  test(`dashboard (${theme})`, async ({ page }) => {
    await setupAuthenticatedSession(page, { theme });
    await page.goto('/dashboard');
    await page.getByText('ADAS HIL Bench 01').waitFor();
    await shoot(page, `dashboard-${theme}`);
  });

  test(`equipment inventory (${theme})`, async ({ page }) => {
    await setupAuthenticatedSession(page, { theme });
    await page.goto('/lab-equipment/computing');
    await page.getByText('PC-ADAS-01').waitFor();
    await shoot(page, `equipment-computing-${theme}`);
  });

  test(`command palette (${theme})`, async ({ page }) => {
    await setupAuthenticatedSession(page, { theme });
    await page.goto('/dashboard');
    await page.getByText('ADAS HIL Bench 01').waitFor();
    await page.keyboard.press('Control+k');
    await page.getByRole('dialog').waitFor();
    await shoot(page, `command-palette-${theme}`);
  });
}

test('dashboard error recovery', async ({ page }) => {
  await setupAuthenticatedSession(page, { failDashboard: true });
  await page.goto('/dashboard');
  await page.getByText('Unable to load dashboard data').waitFor();
  await shoot(page, 'dashboard-error-recovery');
});

test('access denied', async ({ page }) => {
  await setupAuthenticatedSession(page, { denyOperations: true });
  await page.goto('/telemetry/devices');
  await page.getByText('Access denied').first().waitFor();
  await shoot(page, 'access-denied');
});

test('sign-in', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('labmango:theme', 'light'));
  await page.route('**/api/**', (route) => route.fulfill({ status: 401, json: { error: { message: 'Unauthenticated' } } }));
  await page.goto('/login');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await shoot(page, 'login');
});

// ---- Key management --------------------------------------------------------------------------------------
const key = { is_enabled: true, category: 'Rack', loan: null, bookings: [] as unknown[] };
const busy = () => ({
  id: 31, starts_at: new Date(Date.now() - 60_000).toISOString(),
  ends_at: new Date(Date.now() + 7_200_000).toISOString(), is_mine: false, owner_name: 'Maya Patel', is_collected: false,
});

function bookingMock(): KeyMock {
  return {
    manager: false, writes: [],
    board: { id: 1, name: 'KL-01', location: 'Lab A102', slots: [
      { id: 4, number: 1, key: { ...key, id: 14, name: 'Network rack', code: 'N01', bookings: [busy()] } },
      { id: 5, number: 2, key: { ...key, id: 15, name: 'Server rack', code: 'S02' } },
    ] },
  };
}

function lockerMock(): KeyMock {
  const slots = Array.from({ length: 20 }, (_, i) => ({
    id: 40 + i, number: i + 1,
    key: i === 19 ? null : {
      id: 140 + i, name: `Cabinet ${i + 1}`, code: `C${i}`, is_enabled: true, category: 'Cabinet', bookings: [],
      loan: i === 3 ? {
        id: 91, holder_name: 'Alex Chen', is_mine: false, is_overdue: true, booking_id: null,
        checked_out_at: new Date(Date.now() - 7_200_000).toISOString(),
        due_at: new Date(Date.now() - 3_600_000).toISOString(),
      } : null,
    },
  }));
  return { manager: true, writes: [], board: { id: 7, name: 'KL-01', location: 'Lab A102', slots } };
}

for (const theme of themes) {
  test(`key booking and conflict (${theme})`, async ({ page }) => {
    await setupAuthenticatedSession(page, { theme, permissions: MEMBER_KEYS });
    await mockKeyApi(page, bookingMock());
    await page.goto('/keys');
    await page.getByText(/Overlaps a reservation/).waitFor({ timeout: 25_000 });
    await shoot(page, `keys-conflict-${theme}`);
    await page.getByRole('button', { name: /Use next opening/ }).click();
    await shoot(page, `keys-booking-${theme}`);
  });

  test(`key locker (${theme})`, async ({ page }) => {
    await setupAuthenticatedSession(page, { theme });
    await mockKeyApi(page, lockerMock());
    await page.goto('/keys');
    await page.getByRole('button', { name: 'Locker', exact: true }).click({ timeout: 25_000 });
    await page.getByRole('group', { name: 'KL-01 locker layout' }).waitFor();
    await shoot(page, `keys-locker-${theme}`);
  });

  test(`key booking on mobile (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setupAuthenticatedSession(page, { theme, permissions: MEMBER_KEYS });
    await mockKeyApi(page, bookingMock());
    await page.goto('/keys');
    await page.getByPlaceholder('Search keys or slots').waitFor({ timeout: 25_000 });
    await page.getByRole('button', { name: /Server rack/ }).click();
    await shoot(page, `keys-mobile-booking-${theme}`);
  });
}

test.describe('site map', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('site map and building', async ({ page }) => {
    await setupSites(page, EDITOR);
    await page.goto('/dashboard/map');
    await page.locator('.site-map-canvas[data-ready="true"]').waitFor();
    await shoot(page, 'site-map/01-site-map');
    await page.goto('/dashboard/map/buildings/1');
    await page.getByRole('link', { name: 'Data Hall 01' }).waitFor();
    await shoot(page, 'site-map/02-building');
  });

  test('adding a building', async ({ page }) => {
    await setupSites(page, EDITOR);
    await page.goto('/dashboard/map');
    await page.locator('.site-map-canvas[data-ready="true"]').waitFor();
    await page.getByRole('button', { name: 'Add building' }).click();
    const editor = page.locator('.site-editor');
    await editor.getByLabel('Name').fill('DN-LAB');
    await editor.getByLabel('Country').fill('Vietnam');
    await editor.getByLabel('City').fill('Da Nang');
    await editor.getByLabel('Address').fill('12 Example Street');
    await page.locator('.site-map-scale').getByText('100 km').waitFor();
    await page.waitForTimeout(500);
    const map = (await page.locator('.site-map').boundingBox())!;
    await page.mouse.click(map.x + map.width / 2, map.y + map.height / 2); // the map is centred on the city
    await shoot(page, 'site-map/04-add-building');
  });
});
