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

const mango = (page: Page, moment: string) => expect(page.locator(`[data-moment="${moment}"] canvas`)).toBeVisible();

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
  await mango(page, 'working');
  chat.send({ type: 'bot_message', text: 'Which day?' });
  await mango(page, 'idle');
  chat.send({ type: 'bot_message', text: 'Booked for Monday.', is_complete: true });
  await mango(page, 'cheer');

  await page.clock.runFor(121_000);
  await mango(page, 'sleep');
  await input.fill('T');
  await mango(page, 'wake');

  await chat.drop();
  await mango(page, 'plug');
  await expect(page.getByText('Offline', { exact: true })).toBeVisible();
});

/** Every animation Mango shows from now on, in order. */
async function recordMango(page: Page) {
  await page.evaluate(() => {
    const shown: string[] = [];
    Object.assign(window, { mangoShown: shown });
    new MutationObserver(() => {
      const anim = document.querySelector<HTMLElement>('[data-moment]')?.dataset.moment;
      if (anim && anim !== shown[shown.length - 1]) shown.push(anim);
    }).observe(document.body, { subtree: true, childList: true, attributeFilter: ['data-moment'] });
  });
  return () => page.evaluate(() => (window as unknown as { mangoShown: string[] }).mangoShown);
}

test('Mango changes what it does during a slow reply, and plugs the chat back in after losing it', async ({ page }) => {
  const chat = await openChat(page);
  chat.acceptSignIn();
  await mango(page, 'wave');
  const shown = await recordMango(page);

  chat.send({ type: 'bot_state', status: 'Looking for free benches' });
  await expect.poll(shown, { timeout: 12_000 }).toEqual(['working', 'search', 'tapFoot']);

  chat.send({ type: 'error', message: 'The assistant could not complete that request.' });
  await mango(page, 'plug');
  await chat.drop();
  await page.getByRole('button', { name: 'Reconnect' }).click();
  await expect(page.getByText('Connected', { exact: true })).toBeVisible();
  await mango(page, 'idle');
  const afterLoss = (await shown()).slice(3).filter((anim) => anim !== 'plugLook');
  expect(afterLoss).toEqual(['plug', 'pushIn', 'standHappy', 'hop', 'standHappy', 'hop', 'standHappy', 'idle']);
});

test('Reconnect brings the chat back after an error or a dropped connection', async ({ page }) => {
  const chat = await openChat(page);
  chat.acceptSignIn();
  const input = page.getByPlaceholder('Type a message');
  await expect(input).toBeEnabled();

  // The assistant reports an error and leaves its socket open.
  chat.send({ type: 'error', message: 'The assistant could not complete that request.' });
  await expect(input).toBeDisabled();
  await page.getByRole('button', { name: 'Reconnect' }).click();
  await expect(input).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Reconnect' })).toHaveCount(0);

  await chat.drop();
  await expect(page.getByText('The connection to the assistant was lost.')).toBeVisible();
  await page.getByRole('button', { name: 'Reconnect' }).click();
  await expect(input).toBeEnabled();
  await input.fill('Book a bench');
  await input.press('Enter');
  chat.send({ type: 'bot_message', text: 'Which day?' });
  await expect(page.getByText('Which day?')).toBeVisible();
});

test('Mango dresses for the season picked in the header, and undresses with it off', async ({ page }) => {
  const chat = await openChat(page);
  chat.acceptSignIn();
  await mango(page, 'wave');
  await page.getByRole('button', { name: 'Minimize' }).click();
  const avatar = page.getByRole('button', { name: 'Open LabMango assistant' }).locator('img').first();
  await expect(avatar).toHaveAttribute('src', '/mango-avatar.svg');

  await page.getByRole('button', { name: 'Header theme' }).click();
  await page.getByRole('radio', { name: 'Autumn', exact: true }).click();
  await expect(avatar).toHaveAttribute('src', '/mango-avatar-autumn.svg');
  await page.getByRole('radio', { name: 'Minimal' }).click();
  await expect(avatar).toHaveAttribute('src', '/mango-avatar.svg');
});
