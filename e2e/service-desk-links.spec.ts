import { expect, test, type Page } from '@playwright/test';
import { setupAuthenticatedSession } from './support/mocks';

const agent = { id: 7, username: 'alex.chen', display_name: 'Alex Chen' };
const choice = (value: string, label: string) => ({ value, label });

function ticketDetail() {
  return {
    id: 20,
    key: 'SUP-000020',
    number: 20,
    subject: 'Microscope will not power on',
    description: 'The microscope in room 2 does not start.',
    ticket_type: choice('incident', 'Incident'),
    source: choice('web', 'Web'),
    impact: '',
    urgency: '',
    external_reference: '',
    page_path: '',
    client_context: {},
    due_date: null,
    category: { id: 1, name: 'General' },
    priority: { id: 2, name: 'Medium' },
    status: { id: 1, name: 'Open' },
    requester: agent,
    created_by: agent,
    assignee: null,
    team: null,
    labels: [],
    parent: null,
    children: [],
    ticket_links: [] as unknown[],
    watchers: [],
    status_system_state: choice('open', 'Open'),
    is_status_final: false,
    available_transitions: [],
    is_watching: false,
    can_submit_csat: false,
    created_at: '2026-12-20T09:00:00Z',
    updated_at: '2026-12-20T09:00:00Z',
    last_activity_at: '2026-12-20T09:00:00Z',
    resolved_by: null,
    reopen_count: 0,
    sla: {},
    version: 1,
    resource_links: [] as Record<string, unknown>[],
    comments: [],
    attachments: [],
    activities: [],
  };
}

async function mockServiceDesk(page: Page, seed: Partial<ReturnType<typeof ticketDetail>> = {}) {
  const ticket = { ...ticketDetail(), ...seed };
  const writes: { method: string; path: string; query: string; body: unknown }[] = [];

  await page.route('**/api/service-desk/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^.*\/api\/service-desk/, '');
    const method = request.method();
    if (method !== 'GET') {
      writes.push({ method, path, query: url.search, body: request.postDataJSON?.() ?? null });
    }

    if (method === 'GET' && path === '/tickets/SUP-000020') return route.fulfill({ json: { data: ticket } });
    if (method === 'GET' && path === '/tickets') {
      return route.fulfill({
        json: {
          data: [
            { id: 20, key: 'SUP-000020', subject: ticket.subject },
            { id: 15, key: 'SUP-000015', subject: 'Replace power supply' },
          ],
          meta: { pagination: { count: 2, page: 1, page_size: 20 } },
        },
      });
    }
    if (method === 'POST' && path === '/tickets/SUP-000020/links') {
      const link = {
        id: 1,
        link_type: choice('caused_by', 'Caused By'),
        direction: 'outgoing',
        label: 'caused by',
        ticket: { id: 15, name: 'SUP-000015: Replace power supply' },
        ticket_status: { id: 2, name: 'In Progress' },
        ticket_system_state: choice('active', 'Active'),
        created_at: '2026-12-21T10:00:00Z',
      };
      ticket.ticket_links = [link];
      return route.fulfill({ status: 201, json: { data: link } });
    }
    if (method === 'DELETE' && path === '/tickets/SUP-000020/links/1') {
      ticket.ticket_links = [];
      return route.fulfill({ status: 204, body: '' });
    }
    if (method === 'POST' && path === '/tickets/SUP-000020/resources') {
      const link = {
        id: 5,
        resource: { id: '42', name: 'Zeiss Microscope', type: 'equipment' },
        snapshot: { name: 'Zeiss Microscope', code: 'EQ-0042' },
        is_active: true,
        linked_at: '2026-12-21T10:05:00Z',
        linked_by: agent,
        unlinked_at: null,
        unlinked_by: null,
        unlink_reason: '',
        badge: 'Equipment: Zeiss Microscope',
      };
      ticket.resource_links = [link];
      return route.fulfill({ status: 201, json: { data: link } });
    }
    if (method === 'DELETE' && path === '/tickets/SUP-000020/resources') {
      ticket.resource_links = ticket.resource_links.map((link) => ({
        ...link,
        is_active: false,
        unlinked_at: '2026-12-21T10:10:00Z',
        unlinked_by: agent,
        unlink_reason: url.searchParams.get('reason') ?? '',
      }));
      return route.fulfill({ status: 204, body: '' });
    }
    return route.fulfill({ json: { data: [], meta: { pagination: { count: 0, page: 1, page_size: 20 } } } });
  });

  await page.route('**/api/labs/equipment/options**', (route) =>
    route.fulfill({ json: { data: [{ id: 42, name: 'Zeiss Microscope', sku: 'EQ-0042' }] } }),
  );

  return writes;
}

test('agent links a ticket and a lab resource, then removes both', async ({ page }) => {
  await setupAuthenticatedSession(page);
  const writes = await mockServiceDesk(page);
  await page.goto('/service-desk/SUP-000020');

  await expect(page.getByText('No linked tickets yet.')).toBeVisible();
  await expect(page.getByText('No linked resources yet.')).toBeVisible();

  // Ticket to ticket
  await page.getByRole('button', { name: 'Link ticket' }).click();
  await page.getByRole('combobox', { name: 'Link type' }).click();
  await page.getByTitle('Is caused by').click();
  await page.getByRole('combobox', { name: 'Ticket to link' }).fill('SUP');
  await expect(page.getByTitle('SUP-000020 · Microscope will not power on')).toHaveCount(0);
  await page.getByTitle('SUP-000015 · Replace power supply').click();
  await page.getByRole('button', { name: 'Link', exact: true }).click();

  const linked = page.getByRole('link', { name: /SUP-000015/ });
  await expect(linked).toBeVisible();
  await expect(linked).toHaveAttribute('href', '/service-desk/SUP-000015');
  await expect(page.getByText('Caused by', { exact: true })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ has: linked })).toContainText('In Progress');
  expect(writes).toContainEqual(
    expect.objectContaining({
      method: 'POST',
      path: '/tickets/SUP-000020/links',
      body: { target_key: 'SUP-000015', link_type: 'caused_by' },
    }),
  );

  // A second link type to the same ticket is still allowed; the same type is not offered again.
  await page.getByRole('button', { name: 'Link ticket' }).click();
  await page.getByRole('combobox', { name: 'Ticket to link' }).fill('SUP');
  await expect(page.getByTitle('SUP-000015 · Replace power supply')).toBeVisible();
  await page.getByRole('combobox', { name: 'Link type' }).click();
  await page.getByTitle('Is caused by').click();
  await page.getByRole('combobox', { name: 'Ticket to link' }).fill('SUP-');
  await expect(page.getByText('No matching tickets')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  // Ticket to resource
  await page.getByRole('button', { name: 'Link resource' }).click();
  await page.getByRole('combobox', { name: 'Equipment to link' }).fill('Zeiss');
  await page.getByTitle('Zeiss Microscope (EQ-0042)').click();
  await page.getByRole('button', { name: 'Link', exact: true }).click();
  const resources = page.getByRole('list', { name: 'Linked lab resources' });
  await expect(resources).toContainText('Zeiss Microscope');
  await expect(resources).toContainText('Equipment · EQ-0042');
  expect(writes).toContainEqual(
    expect.objectContaining({
      method: 'POST',
      path: '/tickets/SUP-000020/resources',
      body: { resource_type: 'equipment', resource_id: '42' },
    }),
  );

  await page.screenshot({ path: test.info().outputPath('ticket-links.png'), fullPage: true });

  // Remove both
  await page.getByRole('button', { name: 'Remove link to SUP-000015' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('No linked tickets yet.')).toBeVisible();

  await page.getByRole('button', { name: 'Unlink Zeiss Microscope' }).click();
  await page.getByRole('textbox', { name: 'Reason for unlinking' }).fill('Wrong unit');
  await page.getByRole('button', { name: 'Unlink', exact: true }).click();
  await expect(page.getByText('No linked resources yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Show unlinked (1)' }).click();
  const unlinked = page.getByRole('list', { name: 'Unlinked resources' });
  await expect(unlinked).toContainText('Zeiss Microscope');
  await expect(unlinked).toContainText(/Unlinked .*Alex Chen · “Wrong unit”/);

  const unlink = writes.find((w) => w.method === 'DELETE' && w.path === '/tickets/SUP-000020/resources');
  expect(new URLSearchParams(unlink?.query).get('resource_type')).toBe('equipment');
  expect(new URLSearchParams(unlink?.query).get('resource_id')).toBe('42');
  expect(new URLSearchParams(unlink?.query).get('reason')).toBe('Wrong unit');
});

test('people without the agent permission see links but cannot change them', async ({ page }) => {
  await setupAuthenticatedSession(page, { permissions: [] });
  await mockServiceDesk(page, {
    ticket_links: [
      {
        id: 3,
        link_type: choice('blocks', 'Blocks'),
        direction: 'incoming',
        label: 'is blocked by',
        ticket: { id: 12, name: 'SUP-000012: Order spare parts' },
        ticket_status: { id: 3, name: 'Resolved' },
        ticket_system_state: choice('done', 'Done'),
        created_at: '2026-12-21T10:00:00Z',
      },
    ],
    resource_links: [
      {
        id: 6,
        resource: { id: '9', name: 'Old oscilloscope', type: 'equipment' },
        snapshot: { name: 'Old oscilloscope', code: 'EQ-0009' },
        is_active: true,
        linked_at: '2026-12-20T10:00:00Z',
        linked_by: agent,
        unlinked_at: null,
        unlinked_by: null,
        unlink_reason: '',
        badge: 'deleted',
      },
    ],
  });
  await page.goto('/service-desk/SUP-000020');

  await expect(page.getByRole('group', { name: 'Is blocked by tickets' })).toContainText('SUP-000012');
  await expect(page.getByRole('group', { name: 'Is blocked by tickets' })).toContainText('Resolved');
  await expect(page.getByRole('list', { name: 'Linked lab resources' })).toContainText('Old oscilloscope');
  await expect(page.getByText('Deleted', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove link to SUP-000012' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Unlink Old oscilloscope' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Link ticket' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Link resource' })).toHaveCount(0);
});
