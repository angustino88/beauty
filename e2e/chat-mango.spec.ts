import { expect, test, type Page, type WebSocketRoute } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

// Needs a build that knows a chatbot: VITE_WS_URL_CHATBOT=ws://127.0.0.1:4173/chatbot/ws npm run build

/** A chatbot that signs the person in; the test sends everything else through the returned socket. */
async function openChat(page: Page) {
  let socket: WebSocketRoute | undefined;
  let acceptSignIn = () => {};
  const mayConnect = new Promise<void>((resolve) => { acceptSignIn = resolve; });
  await page.routeWebSocket('**/chatbot/ws/booking', (ws) => {
    socket = ws;
    ws.onMessage(async (raw) => {
      if (JSON.parse(String(raw)).type !== 'auth') return;
      await mayConnect;
      ws.send(JSON.stringify({ type: 'auth_success', session_id: 's1' }));
    });
  });
  await setupAuthenticatedSession(page);
  await page.goto('/');
  await expect(page.getByRole('main')).toBeVisible();
  const launcher = page.getByRole('button', { name: 'Open LabMango assistant' });
  test.skip(!(await launcher.isVisible()), 'built without VITE_WS_URL_CHATBOT');
  await launcher.click();
  return { acceptSignIn, send: (message: object) => socket!.send(JSON.stringify(message)), drop: () => socket!.close() };
}

const mango = (page: Page, moment: string) => expect(page.locator(`svg[data-pose="${moment}"]`)).toBeVisible();

test('Mango acts out what the assistant is doing', async ({ page }) => {
  await page.clock.install();
  const chat = await openChat(page);
  await mango(page, 'knock');
  chat.acceptSignIn();
  await mango(page, 'wave');

  const input = page.getByPlaceholder('Type a message');
  await input.fill('Book a bench');
  await input.press('Enter');
  chat.send({ type: 'bot_state', status: 'Looking for free benches' });
  await mango(page, 'work');
  chat.send({ type: 'bot_message', text: 'Which day?' });
  await mango(page, 'listen');
  chat.send({ type: 'bot_message', text: 'Booked for Monday.', is_complete: true });
  await mango(page, 'cheer');

  await page.clock.runFor(121_000);
  await mango(page, 'sleep');
  await input.fill('T');
  await mango(page, 'wake');

  await chat.drop();
  await mango(page, 'unplugged');
  await expect(page.getByText('Offline', { exact: true })).toBeVisible();
});

test('Mango dresses for the season picked in the header, and undresses with it off', async ({ page }) => {
  const chat = await openChat(page);
  chat.acceptSignIn();
  await mango(page, 'wave');
  await page.getByRole('button', { name: 'Minimize' }).click();
  const launcher = page.getByRole('button', { name: 'Open LabMango assistant' });
  const mapleLeaf = launcher.locator('[data-season="autumn"]').first();
  await expect(launcher.locator('svg[data-pose="listen"]')).toBeVisible();
  await expect(launcher.locator('svg[data-pose="wave"]')).toBeHidden();
  await launcher.hover();
  await expect(launcher.locator('svg[data-pose="wave"]')).toBeVisible();
  await expect(launcher.locator('svg[data-pose="listen"]')).toBeHidden();
  await page.mouse.move(0, 0);
  await expect(mapleLeaf).toHaveCount(0);

  await page.getByRole('button', { name: 'Header theme' }).click();
  await page.getByRole('radio', { name: 'Autumn', exact: true }).click();
  await expect(mapleLeaf).toBeVisible();
  await page.getByRole('radio', { name: 'Minimal' }).click();
  await expect(mapleLeaf).toHaveCount(0);
});
