import type { Page } from '@playwright/test';

// The software endpoints of a small lab, in the shape of the generated types: four computers and a repository.
const choice = (value: string, label: string) => ({ value, label });
export const OPERATOR = { id: 7, username: 'alex.chen', display_name: 'Alex Chen' };

const computer = (agentId: number, name: string, extra: Record<string, unknown> = {}) => ({
  agent_id: agentId,
  equipment: { id: agentId + 146, name },
  sku: `CMP-${String(agentId).padStart(4, '0')}`,
  health: choice('online', 'Online'),
  reported_at: '2026-12-21T09:55:00Z' as string | null,
  not_ready_reason: null as ReturnType<typeof choice> | null,
  ...extra,
});

export const COMPUTERS = [
  computer(55, 'PC-ADAS-01'),
  computer(56, 'PC-ADAS-02'),
  computer(57, 'PC-RADAR-01', { health: choice('offline', 'Offline') }),
  computer(58, 'PC-RADAR-02', { not_ready_reason: choice('chocolatey_missing', 'Chocolatey is not installed on this computer') }),
];

const version = (value: string, extra: Record<string, unknown> = {}) => ({
  version: value, published_at: '2026-11-20T00:00:00Z', is_prerelease: false, is_installable: true, ...extra,
});

const PACKAGES = [
  { id: 1, name: '7zip', title: '7-Zip', summary: 'File archiver with a high compression ratio.', versions: [version('24.8.0'), version('23.1.0'), version('22.1.0')] },
  { id: 2, name: 'canoe', title: 'CANoe', summary: 'Development and test of ECUs and networks.', versions: [version('18.2.0'), version('17.3.0')] },
  { id: 3, name: 'git', title: 'Git', summary: 'Version control.', versions: [version('2.48.0-rc1', { is_prerelease: true }), version('2.47.1'), version('2.40.0', { is_installable: false })] },
  { id: 4, name: 'notepadplusplus', title: 'Notepad++', summary: 'Source code editor.', versions: [version('8.7.4'), version('8.6.0')] },
  { id: 5, name: 'python313', title: 'Python 3.13', summary: 'Programming language that lets you work quickly.', versions: [version('3.13.1')] },
  { id: 6, name: 'putty', title: 'PuTTY', summary: 'SSH and serial console client.', versions: [version('0.82.0')] },
  { id: 7, name: 'vscode', title: 'Visual Studio Code', summary: 'Code editor with debugging and Git built in.', versions: [version('1.96.2'), version('1.95.0')] },
  { id: 8, name: 'wireshark', title: 'Wireshark', summary: 'Network protocol analyzer.', versions: [version('4.4.2')] },
].map((row) => ({ ...row, latest_version: row.versions.find((item) => !item.is_prerelease)?.version ?? '' }));

export type MockJob = ReturnType<typeof softwareJob>;

export function softwareJob(id: string, agentId: number, packageName: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    batch_id: 'b-0',
    agent_id: agentId,
    equipment: COMPUTERS.find((row) => row.agent_id === agentId)?.equipment ?? { id: 1, name: 'PC' },
    action: choice('install_software', 'Install software'),
    package_name: packageName,
    version: '',
    state: choice('waiting', 'Waiting'),
    waits_for: null as ReturnType<typeof choice> | null,
    can_cancel: true,
    result_code: '',
    result_detail: '',
    has_result: false,
    created_by: OPERATOR,
    cancelled_by: null as typeof OPERATOR | null,
    created_at: '2026-12-21T10:00:00Z',
    completed_at: null as string | null,
    command: null as Record<string, unknown> | null,
    ...extra,
  };
}

/** The command of a started job, by how it goes. */
export function jobCommand(id: string, status: 'acked' | 'succeeded' | 'failed', extra: Record<string, unknown> = {}) {
  const label = { acked: 'Running', succeeded: 'Succeeded', failed: 'Failed' }[status];
  return {
    id, status: choice(status, label), expires_at: '2026-12-21T10:30:00Z', acked_at: '2026-12-21T10:00:11Z',
    completed_at: status === 'acked' ? null : '2026-12-21T10:02:00Z', result_code: '', result_detail: '', ...extra,
  };
}

export const STATE = {
  waiting: choice('waiting', 'Waiting'),
  running: choice('running', 'Running'),
  succeeded: choice('succeeded', 'Succeeded'),
  not_completed: choice('not_completed', 'Not completed'),
};

interface BatchBody {
  agent_ids: number[];
  changes: { action: string; package_name: string; version?: string }[];
  is_booking_override?: boolean;
  reason?: string;
}

const RULE_STATE = { current: 'Up to date', updating: 'Updating', waiting: 'Waiting', failed: 'Failed' };

/** How one computer stands to a rule. */
export const ruleComputer = (agentId: number, state: keyof typeof RULE_STATE, extra: Record<string, unknown> = {}) => ({
  agent_id: agentId,
  equipment: COMPUTERS.find((row) => row.agent_id === agentId)?.equipment ?? { id: agentId, name: `PC-${agentId}` },
  is_test: false, installed_version: '1.0.0', state: choice(state, RULE_STATE[state]), waits_for: null as ReturnType<typeof choice> | null, detail: null as string | null, ...extra,
});

export type MockRule = ReturnType<typeof softwareRule>;

export function softwareRule(id: string, packageName: string, computers: ReturnType<typeof ruleComputer>[], extra: Record<string, unknown> = {}) {
  const found = PACKAGES.find((row) => row.name === packageName);
  const count = (state: string) => computers.filter((row) => row.state.value === state).length;
  return {
    id, package_name: packageName, title: found?.title ?? null, version: null as string | null, target_version: found?.latest_version ?? null,
    scope: choice('installed', 'Every computer that has it'), is_paused: false, problem: null as ReturnType<typeof choice> | null,
    computer_counts: { current: count('current'), updating: count('updating'), waiting: count('waiting'), failed: count('failed') },
    created_by: OPERATOR, created_at: '2026-12-21T10:00:00Z', updated_by: OPERATOR, updated_at: '2026-12-21T10:00:00Z', ended_at: null as string | null,
    agent_ids: [] as number[], test_agent_ids: [] as number[], computers, ...extra,
  };
}

/** Mocks the rules. `rules` is what the server knows. */
export async function mockSoftwareRules(page: Page, seed: MockRule[] = []) {
  const rules = [...seed];
  const writes: { body: Record<string, unknown>; key: string | null }[] = [];
  await page.route('**/api/software-rules**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const [, id, part, action] = url.pathname.replace(/^.*\/api\/software-rules/, '').split('/');
    if (!id && request.method() === 'POST') {
      const body = request.postDataJSON() as Record<string, unknown>;
      writes.push({ body, key: request.headers()['idempotency-key'] ?? null });
      const old = rules.findIndex((row) => row.id === body.replaces_id);
      const rule = softwareRule(`r-new-${writes.length}`, String(body.package_name), old >= 0 ? rules[old].computers : [ruleComputer(55, 'updating')], {
        version: body.version ?? null, agent_ids: body.agent_ids ?? [], test_agent_ids: body.test_agent_ids ?? [],
        scope: choice(String(body.scope), body.scope === 'selected' ? 'Chosen computers' : 'Every computer that has it'),
      });
      rules.splice(old >= 0 ? old : rules.length, old >= 0 ? 1 : 0, rule);
      return route.fulfill({ status: 201, json: { data: rule } });
    }
    const rule = rules.find((row) => row.id === id) as MockRule;
    if (part === 'actions') {
      if (action === 'end') rules.splice(rules.indexOf(rule), 1);
      else rule.is_paused = action === 'pause';
    }
    const rows = !id ? rules : part === 'computers'
      ? rule.computers.filter((row) => !url.searchParams.get('state') || row.state.value === url.searchParams.get('state'))
      : null;
    return route.fulfill({ json: rows ? { data: rows, meta: { pagination: { count: rows.length, next: null } } } : { data: rule } });
  });
  return { rules, writes };
}

/** Mocks the software endpoints. `jobs` is what the server knows: change it to let the work go on. */
export async function mockSoftwareApi(page: Page, { catalog = {} as Record<string, unknown>, seed = [] as MockJob[] } = {}) {
  /** Installed versions by agent; lowercase package names. */
  const has: Record<number, Record<string, string>> = {
    55: { '7zip': '23.1.0', git: '2.47.1', vscode: '1.95.0' },
    56: { '7zip': '24.8.0', git: '2.47.1' },
    57: { '7zip': '22.1.0' },
  };
  const jobs = [...seed];
  const writes: { body: BatchBody; key: string | null }[] = [];
  const requests: string[] = [];
  const paged = (rows: unknown[], params: URLSearchParams) => {
    const size = Number(params.get('page_size') ?? 50);
    const start = (Number(params.get('page') ?? 1) - 1) * size;
    return { data: rows.slice(start, start + size), meta: { pagination: { count: rows.length, next: null } } };
  };
  const batch = (id: string) => {
    const own = jobs.filter((row) => row.batch_id === id);
    const count = (state: string) => own.filter((row) => row.state.value === state).length;
    return {
      id, is_booking_override: false, reason: '', created_by: OPERATOR, created_at: '2026-12-21T10:00:00Z',
      job_counts: { waiting: count('waiting'), running: count('running'), succeeded: count('succeeded'), not_completed: count('not_completed') },
    };
  };
  const cancel = (job: MockJob) => Object.assign(job, {
    state: STATE.not_completed, can_cancel: false, cancelled_by: OPERATOR, completed_at: '2026-12-21T10:01:00Z', result_code: 'cancelled_by_operator',
  });

  await page.route('**/api/software-computers**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    const ids = params.get('agent_ids')?.split(',').map(Number);
    const q = (params.get('q') ?? '').toLowerCase();
    return route.fulfill({ json: paged(COMPUTERS.filter((row) => (!ids || ids.includes(row.agent_id)) && row.equipment.name.toLowerCase().includes(q)), params) });
  });
  await page.route('**/api/software-catalog', (route) => route.fulfill({
    json: { data: { is_configured: true, synced_at: '2026-12-21T09:00:00Z', error_code: '', ...catalog } },
  }));
  await page.route('**/api/software-packages**', (route) => {
    const url = new URL(route.request().url());
    const id = Number(/\/software-packages\/(\d+)/.exec(url.pathname)?.[1]);
    if (id) return route.fulfill({ json: { data: PACKAGES.find((row) => row.id === id) } });
    requests.push(url.searchParams.toString());
    const ids = (url.searchParams.get('agent_ids') ?? '').split(',').filter(Boolean).map(Number);
    const presence = url.searchParams.get('presence');
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    const rows = PACKAGES.filter((row) => `${row.name} ${row.title}`.toLowerCase().includes(q)).map((row) => ({
      ...row, versions: undefined,
      computers: ids.filter((agent) => has[agent]?.[row.name]).map((agent) => ({
        agent_id: agent, version: has[agent][row.name], has_update: has[agent][row.name] !== row.latest_version,
      })),
    }));
    return route.fulfill({ json: paged(rows.filter((row) => (
      presence === 'installed' ? row.computers.length > 0
        : presence === 'not_installed' ? row.computers.length < ids.length
          : presence === 'update_available' ? row.computers.some((item) => item.has_update) : true
    )), url.searchParams) });
  });
  await page.route('**/api/software-batches**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/software-batches/, '');
    if (path === '' && request.method() === 'POST') {
      const body = request.postDataJSON() as BatchBody;
      writes.push({ body, key: request.headers()['idempotency-key'] ?? null });
      const id = `b-${writes.length}`;
      for (const agent of body.agent_ids) {
        body.changes.forEach((change, index) => jobs.push(softwareJob(`${id}-${agent}-${index}`, agent, change.package_name, {
          batch_id: id,
          version: change.version ?? '',
          action: choice(change.action, change.action === 'install_software' ? 'Install software' : 'Remove software'),
        })));
      }
      return route.fulfill({ status: 201, json: { data: batch(id) } });
    }
    const [, id, action] = path.split('/');
    if (action === 'actions') jobs.filter((row) => row.batch_id === id && row.can_cancel).forEach(cancel);
    return route.fulfill({ json: { data: batch(id) } });
  });
  await page.route('**/api/software-jobs**', (route) => {
    const url = new URL(route.request().url());
    const id = /\/software-jobs\/([^/]+)\/actions\/cancel/.exec(url.pathname)?.[1];
    if (id) return route.fulfill({ json: { data: cancel(jobs.find((row) => row.id === id) as MockJob) } });
    requests.push(`jobs?${url.searchParams}`);
    const [state, batchId, agentId] = ['state', 'batch_id', 'agent_id'].map((name) => url.searchParams.get(name));
    return route.fulfill({ json: paged(jobs.filter((row) => (
      (!state || row.state.value === state) && (!batchId || row.batch_id === batchId) && (!agentId || row.agent_id === Number(agentId))
    )), url.searchParams) });
  });
  return { jobs, writes, requests, has };
}
