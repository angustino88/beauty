import { expect, test, type Page } from '@playwright/test';
import { MOCK_USER, setupAuthenticatedSession } from './support/mocks';

// Needs a build that knows a chatbot: VITE_WS_URL_CHATBOT=ws://127.0.0.1:4173/chatbot/ws npm run build

/** A chatbot that answers each message with the reply given for it, and remembers what it was sent. */
async function openChat(page: Page, replies: Record<string, object>) {
  const sent: string[] = [];
  await page.routeWebSocket('**/chatbot/ws/booking', (ws) => {
    const say = (message: object) => ws.send(JSON.stringify({ type: 'bot_message', is_complete: false, choices: null, ...message }));
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw));
      if (message.type === 'auth') {
        ws.send(JSON.stringify({ type: 'auth_success', session_id: 's1' }));
        say({ text: 'Hi Alex! What do you need?' });
      }
      if (message.type === 'user_message') {
        sent.push(message.text);
        if (replies[message.text]) say(replies[message.text]);
      }
    });
  });
  await page.goto('/');
  await expect(page.getByRole('main')).toBeVisible();
  const launcher = page.getByRole('button', { name: 'Open LabMango assistant' });
  test.skip(!(await launcher.isVisible()), 'built without VITE_WS_URL_CHATBOT');
  await launcher.click();
  await expect(page.getByText('Hi Alex! What do you need?')).toBeVisible();
  return sent;
}

test('a booking goes from a starter to its details to Confirm', async ({ page }) => {
  await setupAuthenticatedSession(page);
  const sent = await openChat(page, {
    'I want to book a bench': {
      text: 'Please check and confirm.\n\nPlease confirm this booking:\n• Bench: RF Bench 7 (Room 101)\n• When: Tue 16 Dec 14:00–16:00',
      choices: ['Confirm', 'Change details', 'Discard'],
    },
    Confirm: { text: 'Booked: RF Bench 7, Tue 16 Dec 14:00–16:00.\nBooking code: BK-7', is_complete: true },
  });
  const starters = page.getByRole('group', { name: 'Things to ask' });
  await starters.getByRole('button', { name: 'Book a bench' }).click();
  await expect(starters).toHaveCount(0);

  const chat = page.getByRole('log', { name: 'Conversation' });
  await expect(chat.getByRole('term').filter({ hasText: 'Bench' })).toBeVisible();
  await expect(chat.getByRole('definition').filter({ hasText: 'RF Bench 7 (Room 101)' })).toBeVisible();
  await expect(page.locator('textarea')).toBeDisabled();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(chat.getByText('Booked', { exact: true })).toBeVisible();
  await expect(chat.getByRole('definition').filter({ hasText: 'BK-7' })).toBeVisible();
  await expect(page.locator('textarea')).toBeEnabled();
  expect(sent).toEqual(['I want to book a bench', 'Confirm']);
});

test('the commands button lists the commands, and leaves a draft alone', async ({ page }) => {
  await setupAuthenticatedSession(page);
  const sent = await openChat(page, {
    '/usage': { text: 'Today (UTC) you have used 1,200 tokens in 3 messages.' },
    '/menu': { text: 'Hi Alex! What do you need?' },
  });
  const input = page.locator('textarea');
  await input.fill('Is RF Bench 7');
  await page.getByRole('button', { name: 'Chat commands' }).click();
  await page.getByRole('button', { name: '/usage' }).click();
  await expect(page.getByText('you have used 1,200 tokens')).toBeVisible();
  await expect(input).toHaveValue('Is RF Bench 7');
  await expect(page.getByRole('group', { name: 'Things to ask' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Chat commands' }).click();
  await page.getByRole('button', { name: '/menu' }).click();
  await expect(page.getByRole('group', { name: 'Things to ask' })).toBeVisible();
  expect(sent).toEqual(['/usage', '/menu']);
});

test('equipment starters are only for people who manage lab operations', async ({ page }) => {
  await setupAuthenticatedSession(page);
  await page.route('**/api/users/me**', (route) => route.fulfill({
    json: { data: { ...MOCK_USER.data, effective_permissions: { labs: [] } } },
  }));
  await openChat(page, {});
  const starters = page.getByRole('group', { name: 'Things to ask' });
  await expect(starters.getByRole('button', { name: 'Lab rules' })).toBeVisible();
  await expect(starters.getByRole('button', { name: 'Find equipment' })).toHaveCount(0);
  await expect(starters.getByRole('button')).toHaveCount(6);
});
