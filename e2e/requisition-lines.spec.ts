import { expect, test, type Page } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

type Line = Record<string, unknown> & { id: number; description: string; quantity: number };
const eur = (amount: string) => ({ amount, currency: 'EUR' });
const line = (id: number, description: string, rest: Partial<Line> = {}): Line => ({
  id, requisition: { id: 21, name: '21' }, description, quantity: 1, unit: 'pcs', unit_price: eur('10.00'), line_value: eur('10.00'),
  priority: null, purpose: 'Bench build', notes: '', quantity_accepted: 0, quantity_rejected: 0, quantity_closed: 0, close_reason: null,
  replaces_id: null, replaced_by: [], quantity_outstanding: 1, allocated_count: 0, version: 1, created_at: '2026-12-01T10:00:00Z', ...rest,
});
const STEPS = [['draft', 'Draft'], ['submitted', 'Sent to company'], ['ordered', 'Ordered by company'], ['received', 'Received']]
  .map(([value, label]) => ({ value, label }));

interface Mock { status: string; lines: Line[]; writes: { path: string; body: { creates?: Record<string, unknown>[] } }[]; failList?: boolean }

async function mockRequisition(page: Page, mock: Mock) {
  await setupAuthenticatedSession(page, { permissions: ['dashboard.read', 'procurement.request', 'procurement.receive'] });
  const requisition = () => {
    const units = mock.lines.reduce((sum, item) => sum + item.quantity, 0);
    return {
      id: 21, requisition_number: 'RQN-000021', supplier: 'Red Lantern', purchase_order_number: '', company_request_number: '',
      request_date: '2026-12-01', needed_by_date: null, submitted_at: null, total: eur('100.00'),
      status: STEPS.find((step) => step.value === mock.status), notes: 'Spares for the bench', version: 1 + mock.writes.length,
      item_count: mock.lines.length, lines_total: eur('100.00'), unpriced_line_count: 0,
      receiving: { ordered_quantity: units, accepted_quantity: 0, rejected_quantity: 0, closed_quantity: 0, outstanding_quantity: units,
        allocated_quantity: 0, active_receipt_count: 0, voided_receipt_count: 0, active_document_count: 0, pricing_status: { value: 'priced', label: 'Priced' } },
      allowed_transitions: mock.status === 'draft' ? [{ value: 'submitted', label: 'Send to company' }] : [],
      channel: { value: 'company_procurement', label: 'Company procurement' }, lifecycle: STEPS, counterparty_label: 'Vendor', commit_evidence: [],
      owner: { id: 7, username: 'alex.chen', display_name: 'Alex Chen' },
      access: { role: { value: 'owner', label: 'Owner' }, can_edit_draft: true, can_manage_collaborators: true, can_read: true, can_act: true, can_receive: true },
      collaborator_count: 0, is_overdue: false, amendment_number: 0, approval: null, created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z',
    };
  };
  await page.route(/\/api\/labs\/requisition/, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/report-presence')) return route.fulfill({ json: { data: { version: requisition().version, online: [] } } });
    if (request.method() !== 'GET') {
      const body = request.postDataJSON();
      mock.writes.push({ path, body });
      const created = (body.creates ?? []).map((fields: Partial<Line>, index: number) => line(900 + mock.lines.length + index, '', fields));
      mock.lines = [...mock.lines, ...created];
      return route.fulfill({ json: { data: { updated: [], created, deleted: [], conflicts: [] } } });
    }
    if (path.endsWith('/requisitions') && mock.failList) return route.fulfill({ status: 500, json: { error: { message: 'Server error' } } });
    if (path.endsWith('/requisitions')) return route.fulfill({ json: { data: [requisition()], meta: { pagination: { count: 1, page: 1, page_size: 10 } } } });
    if (path.endsWith('/requisitions/21')) return route.fulfill({ json: { data: requisition() } });
    if (path.endsWith('/items/draft')) return route.fulfill({ json: { data: mock.lines } });
    if (path.endsWith('/requisition-priorities')) return route.fulfill({ json: { data: [{ id: 2, code: 'normal', name: 'Normal' }] } });
    if (path.endsWith('/summary')) return route.fulfill({ json: { data: {} } });
    return route.fulfill({ json: { data: [], meta: { pagination: { count: 0 } } } });
  });
}

const newMock = (rest: Partial<Mock> = {}): Mock => ({ status: 'draft', lines: [line(1, 'Cable'), line(2, 'Rack', { purpose: '' })], writes: [], ...rest });
const added = (mock: Mock) => mock.writes.filter((write) => write.path.endsWith('/apply-line-changes')).flatMap((write) => write.body.creates ?? []);
const sheet = (page: Page) => page.getByRole('grid', { name: 'Requisition lines' });

test('typing across the last row with Tab adds one line', async ({ page }) => {
  const mock = newMock();
  await mockRequisition(page, mock);
  await page.goto('/requisitions?open=21');
  await sheet(page).locator('[data-row="-1"][data-col="0"]').click();
  for (const text of ['Probe', '5', 'pcs', '12.50']) {
    await page.keyboard.type(text);
    await page.keyboard.press('Tab');
  }
  await page.keyboard.type('Calibration');
  await page.keyboard.press('Enter');
  await expect.poll(() => added(mock).length).toBe(1);
  await page.waitForTimeout(500);
  expect(added(mock)).toHaveLength(1);
  expect(JSON.stringify(added(mock)[0])).toMatch(/Probe.*Calibration|Calibration.*Probe/);
});

test('a pasted table with unreadable rows opens the import, where they can be fixed', async ({ page }) => {
  const mock = newMock();
  await mockRequisition(page, mock);
  await page.goto('/requisitions?open=21');
  await sheet(page).locator('[data-row="-1"][data-col="0"]').click();
  await sheet(page).evaluate((grid) => {
    const data = new DataTransfer();
    data.setData('text/plain', 'Item\tQty\tUnit price\nCable\t5\t2.50\nRack\ttwo\t10');
    grid.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  const dialog = page.getByRole('dialog', { name: 'Import line items' });
  await expect(dialog.getByText('1 line ready · 1 row left out until fixed')).toBeVisible();
  await dialog.getByLabel('Qty, row 3').fill('2');
  await dialog.getByRole('button', { name: 'Add 2 lines' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => added(mock).length).toBe(2);
});

test('the header leads to the lines without a purpose', async ({ page }) => {
  await mockRequisition(page, newMock());
  await page.goto('/requisitions?open=21');
  await expect(sheet(page).locator('tr[aria-rowindex]')).toHaveCount(2);
  await page.getByRole('button', { name: 'Show lines' }).click();
  await expect(sheet(page).locator('tr[aria-rowindex]')).toHaveCount(1);
  await expect(sheet(page).getByText('Rack', { exact: true })).toBeVisible();
});

test('revised prices keep edits of lines that are no longer shown', async ({ page }) => {
  const lines = Array.from({ length: 200 }, (_, index) => line(index + 1, `Part ${String(index + 1).padStart(3, '0')}`));
  await mockRequisition(page, newMock({ status: 'ordered', lines }));
  await page.goto('/requisitions?open=21');
  await page.getByRole('button', { name: /^More/ }).first().click();
  await page.getByRole('menuitem', { name: 'Revise prices' }).click();
  const dialog = page.getByRole('dialog', { name: 'Revise prices' });
  await dialog.getByLabel('Unit price of Part 001').fill('11');
  await dialog.getByLabel('Find a line').fill('part 200');
  await dialog.getByLabel('Unit price of Part 200').fill('12');
  await page.keyboard.press('Tab');
  await expect(dialog.getByText('2 prices changed')).toBeVisible();
  await dialog.getByLabel('Find a line').fill('part 001');
  await expect(dialog.getByLabel('Unit price of Part 001')).toHaveValue('11.00');
});

test('a list that cannot be loaded says so instead of looking empty', async ({ page }) => {
  await mockRequisition(page, newMock({ failList: true }));
  await page.goto('/requisitions');
  await expect(page.getByText('Unable to load the requisitions')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});
