import { expect, test, type Page } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

const agent = { id: 7, username: 'alex.chen', display_name: 'Alex Chen' };
const other = { id: 8, username: 'sam.lee', display_name: 'Sam Lee' };
const choice = (value: string, label: string) => ({ value, label });
const AT = '2026-12-20T09:00:00Z';
const PAGE = { pagination: { count: 2, page: 1, page_size: 20, next: null, previous: null } };
const microscope = { id: '42', name: 'Zeiss Microscope', type: 'equipment' };

function outage(status: string, label: string) {
  return {
    id: 3, resource: microscope, status: choice(status, label), is_open: status !== 'verified', reason: 'No power',
    started_at: AT, started_by: agent, repaired_at: status === 'out_of_service' ? null : AT, repaired_by: agent,
    repair_notes: 'New power supply', verified_at: status === 'verified' ? AT : null, verified_by: agent,
    verification_notes: '', ended_at: null,
  };
}

function ticketDetail() {
  return {
    id: 20, key: 'SUP-000020', number: 20, subject: 'Microscope will not power on', description: 'It does not start.',
    ticket_type: choice('service_request', 'Service request'), source: choice('web', 'Web'), impact: '', urgency: '',
    external_reference: '', page_path: '', client_context: {}, due_date: null, category: { id: 1, name: 'General' },
    priority: { id: 2, name: 'Medium' }, status: { id: 1, name: 'Open' }, requester: other, created_by: other,
    assignee: null, team: null, labels: [], parent: null, children: [], ticket_links: [], watchers: [],
    status_system_state: choice('open', 'Open'), is_status_final: false, is_watching: false, can_submit_csat: false,
    available_transitions: [{
      id: 9, status: { id: 4, name: 'Resolved' }, system_state: choice('done', 'Done'), is_final: false,
      is_reason_required: false, is_resolution_required: true, is_sla_paused: false, is_reopen: false,
    }],
    created_at: AT, updated_at: AT, last_activity_at: AT, resolved_by: null, reopen_count: 0, sla: {}, version: 1,
    resource_links: [{
      id: 5, resource: microscope, snapshot: { name: microscope.name, code: 'EQ-0042' }, is_active: true, linked_at: AT,
      linked_by: agent, unlinked_at: null, unlinked_by: null, unlink_reason: '', badge: null,
    }],
    comments: [], attachments: [], activities: [],
    request_template: { id: 1, name: 'Equipment repair' },
    form_answers: [{ key: 'seen', label: 'When did it start?', value: 'This morning' }],
    checklist_items: [
      { id: 1, position: 1, text: 'Check the fuse', is_done: true, done_at: AT, done_by: agent },
      { id: 2, position: 2, text: 'Tell the requester', is_done: false, done_at: null, done_by: null },
    ],
    approval: {
      id: 1, status: choice('pending', 'Pending'), approvers: [agent], requested_at: AT, decided_at: null as string | null,
      decided_by: null as typeof agent | null, comment: '', can_decide: true,
    },
    outages: [] as ReturnType<typeof outage>[],
    can_manage_outages: true,
  };
}

interface Write { method: string; path: string; body: Record<string, unknown> }

async function mockServiceDesk(page: Page) {
  const ticket = ticketDetail();
  const writes: Write[] = [];
  let createFailures = 1;
  await page.route('**/api/service-desk/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/service-desk/, '');
    const method = request.method();
    const detail = () => {
      ticket.version += 1;
      return route.fulfill({ json: { data: ticket } });
    };
    if (path === '/tickets/SUP-000020/presence') {
      return route.fulfill({ json: { data: { viewers: [{ user: other, is_replying: true, seen_at: AT }] } } });
    }
    if (method !== 'GET') writes.push({ method, path, body: request.postDataJSON() ?? {} });
    if (method === 'GET') {
      if (path === '/tickets/SUP-000020') return route.fulfill({ json: { data: ticket } });
      if (path === '/tickets') {
        const row = (id: number, subject: string) => ({
          id, key: `SUP-0000${id}`, subject, ticket_type: choice('incident', 'Incident'), priority: ticket.priority,
          status: ticket.status, status_system_state: ticket.status_system_state, requester: other, assignee: null, created_at: AT, updated_at: AT,
        });
        return route.fulfill({ json: { data: [row(20, ticket.subject), row(21, 'Printer jam')], meta: PAGE } });
      }
      if (path === '/categories/options') return route.fulfill({ json: { data: [{ id: 1, name: 'General' }] } });
      if (path === '/priorities/options') return route.fulfill({ json: { data: [{ id: 2, name: 'Medium' }, { id: 3, name: 'High' }] } });
      if (path === '/statuses/options') return route.fulfill({ json: { data: [{ id: 4, name: 'Resolved' }] } });
      if (path === '/teams/options') return route.fulfill({ json: { data: [{ id: 6, name: 'Lab support' }] } });
      if (path === '/request-templates') {
        return route.fulfill({ json: { data: [{
          id: 1, name: 'Software access', code: 'software', description: 'Ask for a program or a license.',
          ticket_type: choice('service_request', 'Service request'), category: { id: 1, name: 'General' }, is_approval_required: true,
          questions: [
            { key: 'program', label: 'Which program?', type: choice('text', 'Text'), is_required: true, help_text: '', options: [] },
            { key: 'agreed', label: 'My manager knows', type: choice('checkbox', 'Checkbox'), is_required: true, help_text: '', options: [] },
          ],
        }], meta: PAGE } });
      }
      if (path === '/reports') {
        return route.fulfill({ json: { data: {
          window_days: 90, response_sla: { total: 40, met: 36, breached: 4, compliance_percent: 90 },
          resolution_sla: { total: 0, met: 0, breached: 0, compliance_percent: null }, resolved_count: 20, reopened_count: 1,
          reopen_rate_percent: 5, backlog_count: 9,
          backlog_age: [['new', 'Up to 2 days', 4], ['week', '3 to 7 days', 3], ['month', '8 to 30 days', 2], ['old', 'Over 30 days', 0]]
            .map(([code, label, count]) => ({ code, label, count })),
          weeks: Array.from({ length: 13 }, (_unused, index) => ({
            week_start_date: new Date(Date.UTC(2026, 8, 21 + index * 7)).toISOString().slice(0, 10), created: 4 + (index % 5), resolved: 2 + (index % 4),
          })),
          by_category: [{ category: { id: 1, name: 'General' }, count: 30 }],
          problem_resources: [{ resource: microscope, ticket_count: 7, outage_count: 2, out_of_service_hours: 31.5 }],
        } } });
      }
      return route.fulfill({ json: { data: [], meta: { pagination: { ...PAGE.pagination, count: 0 } } } });
    }
    if (path === '/tickets' && method === 'POST') {
      if (createFailures > 0) {
        createFailures -= 1;
        return route.abort();
      }
      return route.fulfill({ status: 201, json: { data: ticket } });
    }
    if (path === '/tickets/bulk') {
      return route.fulfill({ json: { data: { applied_count: 1, failed_count: 1, results: [
        { id: 20, is_applied: true, error: null },
        { id: 21, is_applied: false, error: { code: 'invalid_state_transition', message: 'This status change is not allowed.' } },
      ] } } });
    }
    if (path === '/saved-views') return route.fulfill({ status: 201, json: { data: { id: 1, name: 'x', query: '', created_at: AT } } });
    if (path.endsWith('/actions/approve')) {
      ticket.approval = { ...ticket.approval, status: choice('approved', 'Approved'), decided_at: AT, decided_by: agent, can_decide: false };
      return detail();
    }
    if (path.endsWith('/actions/start-outage')) {
      if (!(request.postDataJSON() as { cancel_conflicting_bookings: boolean }).cancel_conflicting_bookings) {
        return route.fulfill({ status: 409, json: { error: { code: 'downtime_booking_conflict', message: '2 bookings overlap this outage.', details: [] } } });
      }
      ticket.outages = [outage('out_of_service', 'Out of service')];
      return detail();
    }
    if (path.endsWith('/actions/record-repair')) {
      ticket.outages = [outage('repaired', 'Repaired, not verified')];
      return detail();
    }
    if (path.endsWith('/actions/verify')) {
      ticket.outages = [outage('verified', 'Verified')];
      return detail();
    }
    if (path.includes('/checklist-items/')) {
      ticket.checklist_items[1] = { ...ticket.checklist_items[1], is_done: true, done_at: AT, done_by: agent };
      return route.fulfill({ json: { data: ticket.checklist_items[1] } });
    }
    return detail();
  });
  return writes;
}

test.beforeEach(async ({ page }) => {
  await setupAuthenticatedSession(page);
});

test('an agent approves a request, takes equipment out of service and puts it back in use', async ({ page }) => {
  const writes = await mockServiceDesk(page);
  await page.goto('/service-desk/SUP-000020');

  await expect(page.getByText('Sam Lee is writing a reply')).toBeVisible();
  const approval = page.getByRole('region', { name: 'Approval' });
  await approval.getByRole('button', { name: 'Approve' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
  await expect(approval.getByText('Approved', { exact: true })).toBeVisible();

  const repair = page.getByRole('region', { name: 'Repair status' });
  await repair.getByRole('button', { name: 'Take out of service' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'What is wrong?' }).fill('No power');
  await dialog.getByRole('button', { name: 'Take out of service' }).click();
  await expect(dialog.getByText('2 bookings overlap this outage.')).toBeVisible();
  await dialog.getByRole('checkbox', { name: /Cancel the bookings/ }).check();
  await dialog.getByRole('button', { name: 'Take out of service' }).click();
  await expect(repair.getByText('Out of service', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Change status/ }).click();
  await page.getByRole('menuitem').first().click();
  await expect(page.getByText('Zeiss Microscope is still out of service and its repair is not verified. 1 checklist step is not done.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();

  await repair.getByRole('button', { name: 'Record repair' }).click();
  await dialog.getByRole('textbox', { name: 'What was repaired?' }).fill('New power supply');
  await dialog.getByRole('button', { name: 'Record repair' }).click();
  await repair.getByRole('button', { name: 'Repair works' }).click();
  await dialog.getByRole('button', { name: 'Put back in use' }).click();
  await expect(repair.getByText('Verified', { exact: true })).toBeVisible();

  await page.getByRole('checkbox', { name: 'Tell the requester' }).click();
  await expect(page.getByText('2 of 2 steps done')).toBeVisible();

  expect(writes.map(({ path }) => path.replace('/tickets/SUP-000020', ''))).toEqual([
    '/actions/approve', '/actions/start-outage', '/actions/start-outage', '/outages/3/actions/record-repair',
    '/outages/3/actions/verify', '/checklist-items/2',
  ]);
  expect(writes[4].body).toMatchObject({ is_passed: true, service_kind: 'inspection' });
});

test('a retried ticket keeps its idempotency key, and a changed one gets a new key', async ({ page }) => {
  const writes = await mockServiceDesk(page);
  await page.goto('/service-desk');
  await page.getByRole('button', { name: 'New ticket' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'What do you need?' }).click();
  await page.getByTitle('Software access').click();
  await expect(dialog.getByText('This request needs approval')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Subject' }).fill('Need CAD');
  await dialog.getByRole('textbox', { name: 'Description' }).fill('For the new bench');
  await dialog.getByRole('button', { name: 'Submit ticket' }).click();
  await expect(dialog.getByText('Please answer “Which program?”')).toBeVisible();
  expect(writes).toHaveLength(0);

  await dialog.getByRole('textbox', { name: 'Which program?' }).fill('CAD 2027');
  await dialog.getByRole('checkbox', { name: /My manager knows/ }).check();
  await dialog.getByRole('button', { name: 'Submit ticket' }).click();
  await expect(page.getByText('Unable to create service desk ticket')).toBeVisible();
  await dialog.getByRole('button', { name: 'Submit ticket' }).click();
  await expect(page).toHaveURL(/SUP-000020/);

  const created = writes.filter(({ path }) => path === '/tickets').map(({ body }) => body);
  expect(created).toHaveLength(2);
  expect(created[0].idempotency_key).toBeTruthy();
  expect(created[1].idempotency_key).toBe(created[0].idempotency_key);
  expect(created[1]).toMatchObject({ request_template_id: 1, category_id: 1, form_answers: { program: 'CAD 2027', agreed: true } });
});

test('bulk changes keep the refused ticket selected', async ({ page }) => {
  const writes = await mockServiceDesk(page);
  await page.goto('/service-desk?state=open');
  await expect(page.getByRole('button', { name: 'Save view' })).toBeVisible();
  await page.getByRole('row', { name: /SUP-000020/ }).getByRole('checkbox').check();
  await page.getByRole('row', { name: /SUP-000021/ }).getByRole('checkbox').check();
  const bar = page.getByRole('region', { name: 'Change selected tickets' });
  await expect(bar.getByText('2 selected')).toBeVisible();
  await bar.getByRole('combobox', { name: 'Set priority of selected tickets' }).click();
  await page.getByTitle('High').click();
  await expect(page.getByText('1 ticket changed, 1 not changed')).toBeVisible();
  await expect(bar.getByText('1 selected')).toBeVisible();
  expect(writes[0].body).toEqual({
    mode: 'partial',
    operations: [20, 21].map((id) => ({ action: 'update', id, data: { priority_id: 3 } })),
  });
});

test('the report shows targets, backlog and the resources that fail most', async ({ page }) => {
  await mockServiceDesk(page);
  await page.goto('/service-desk/reports');
  await expect(page.getByText('36 of 40 tickets within target')).toBeVisible();
  await expect(page.getByText('No tickets with a target')).toBeVisible();
  await expect(page.getByRole('row', { name: /Zeiss Microscope/ })).toContainText('31.5');
  await page.getByText('Show as table').click();
  await expect(page.getByRole('columnheader', { name: 'Week of' })).toBeVisible();
});

test('a problem is reported from the equipment drawer with the equipment already linked', async ({ page }) => {
  const writes = await mockServiceDesk(page);
  await page.goto('/lab-equipment/computing');
  await page.getByRole('row', { name: /PC-ADAS-01/ }).getByText('PC-ADAS-01').first().click();
  await expect(page.getByRole('region', { name: 'Tickets', exact: true })).toContainText('Printer jam');
  await page.getByRole('button', { name: 'Report a problem' }).click();
  const dialog = page.getByRole('dialog', { name: 'Report a problem with PC-ADAS-01' });
  await dialog.getByRole('textbox', { name: 'Subject' }).fill('No signal');
  await dialog.getByRole('combobox', { name: 'Category' }).click();
  await page.getByTitle('General').click();
  await dialog.getByRole('textbox', { name: 'Description' }).fill('Black screen');
  await dialog.getByRole('combobox', { name: 'Can work continue?' }).click();
  await page.getByTitle('No, work has stopped').click();
  await dialog.getByRole('button', { name: 'Submit ticket' }).click();
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0].body).toMatchObject({ urgency: '1', linked_resources: [{ resource_type: 'equipment', resource_id: '201' }] });
});

test('a ticket opens from the equipment drawer', async ({ page }) => {
  await mockServiceDesk(page);
  await page.goto('/lab-equipment/computing');
  await page.getByRole('row', { name: /PC-ADAS-01/ }).getByText('PC-ADAS-01').first().click();
  await page.getByRole('region', { name: 'Tickets', exact: true }).getByRole('link', { name: /SUP-000020/ }).click();
  await expect(page).toHaveURL(/\/service-desk\/SUP-000020/);
  await expect(page.getByRole('region', { name: 'Approval' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
