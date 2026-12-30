import { expect, test, type Page } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

// Needs a build that knows a chatbot: VITE_WS_URL_CHATBOT=ws://127.0.0.1:4173/chatbot/ws npm run build
type Doc = Record<string, unknown> & { name: string; source: string };

const doc = (name: string, over: Partial<Doc> = {}): Doc => ({
  name,
  title: name.replace(/\.\w+$/, ''),
  source: 'upload',
  size_bytes: 2048,
  modified_at: '2026-12-26T02:00:00+00:00',
  page_count: null,
  is_used: true,
  problem: null,
  ...over,
});

async function mockChatbot(page: Page, documents: Doc[], canUpload = true) {
  const writes: string[] = [];
  await page.route('**/knowledge/documents**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const name = decodeURIComponent(url.pathname.split('/knowledge/documents/')[1] ?? '');
    if (request.method() === 'GET') {
      return route.fulfill({
        json: { data: { documents, can_upload: canUpload, max_file_bytes: 20 * 1024 * 1024, accepted_extensions: ['.md', '.docx', '.pdf'] } },
      });
    }
    writes.push(`${request.method()} ${name}${url.search}`);
    expect(request.headers().authorization).toBe('Bearer mock-access-token');
    expect(request.headers()['x-csrftoken']).toBeUndefined();
    if (name === 'scan.pdf') {
      return route.fulfill({
        status: 422,
        json: { error: { code: 'document_unusable', message: 'The file was not added: the PDF holds no text; a scanned PDF needs OCR first.' } },
      });
    }
    const index = documents.findIndex((item) => item.name === name);
    if (request.method() === 'DELETE') {
      documents.splice(index, 1);
      return route.fulfill({ status: 204 });
    }
    if (index < 0) documents.push(doc(name));
    return route.fulfill({ json: { data: doc(name) } });
  });
  return writes;
}

async function open(page: Page, permissions = ['dashboard.read', 'workbook.import'], path = '/assistant-documents') {
  await setupAuthenticatedSession(page, { permissions });
  await page.goto(path);
}

const file = (name: string) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from('# Rules') });

test('an administrator uploads, replaces and deletes documents', async ({ page }) => {
  const writes = await mockChatbot(page, [doc('Policy.pdf', { source: 'folder' }), doc('Visitors.md')]);
  await open(page);
  await expect(page.getByRole('heading', { name: 'Assistant documents' })).toBeVisible();
  test.skip(await page.getByText('not configured for this environment').isVisible(), 'built without VITE_WS_URL_CHATBOT');
  await expect(page.getByRole('button', { name: 'Delete Policy.pdf' })).toHaveCount(0);

  const input = page.locator('input[type="file"]');
  await input.setInputFiles([file('Food.md'), file('old.doc'), file('scan.pdf'), file('Visitors.md')]);
  await expect(page.getByText('old.doc: This file type is not supported')).toBeVisible();
  await expect(page.getByText('a scanned PDF needs OCR first')).toBeVisible();
  const replace = page.getByRole('alertdialog', { name: 'Replace this document?' });
  await replace.getByRole('button', { name: 'Replace' }).click();
  await expect(replace).toBeHidden();

  await page.getByRole('button', { name: 'Delete Food.md' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: 'Delete Food.md' })).toHaveCount(0);
  expect(writes).toEqual([
    'PUT Food.md?replace=false', 'PUT scan.pdf?replace=false', 'PUT Visitors.md?replace=true', 'DELETE Food.md',
  ]);
});

test('other people cannot open the page', async ({ page }) => {
  await mockChatbot(page, []);
  await open(page, ['dashboard.read', 'lab_operations.manage']);
  await expect(page).toHaveTitle('Access denied · LabMango');
  await expect(page.getByRole('heading', { name: 'Assistant documents' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Assistant documents' })).toHaveCount(0);
});

test('the guide walks through the page', async ({ page }) => {
  await mockChatbot(page, [doc('Visitors.md')]);
  await open(page, ['dashboard.read', 'workbook.import'], '/get-started');
  await page.getByRole('button', { name: 'Start Teach the chat assistant the lab rules' }).click();
  await expect(page.getByRole('heading', { name: 'What the assistant has read' })).toBeVisible();
  await expect(page).toHaveURL(/assistant-documents/);
});
