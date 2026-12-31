import type { Page } from '@playwright/test';

// The software endpoints of a small lab, in the shape of the generated types: four computers and a repository.
const choice = (value: string, label: string) => ({ value, label });
export const OPERATOR = { id: 7, username: 'alex.chen', display_name: 'Alex Chen' };

export const computer = (agentId: number, name: string, extra: Record<string, unknown> = {}) => ({
  agent_id: agentId,
  equipment: { id: agentId + 146, name },
  sku: `CMP-${String(agentId).padStart(4, '0')}`,
  health: choice('online', 'Online'),
  reported_at: '2026-12-21T09:55:00Z' as string | null,
  not_ready_reason: null as ReturnType<typeof choice> | null,
  availability: choice('ready', 'Ready'),
  booking_ends_at: null as string | null,
  ...extra,
});

export const COMPUTERS = [
  computer(55, 'PC-ADAS-01'),
  computer(56, 'PC-ADAS-02'),
  computer(57, 'PC-RADAR-01', { health: choice('offline', 'Offline'), availability: choice('offline', 'Offline') }),
  computer(58, 'PC-RADAR-02', {
    not_ready_reason: choice('chocolatey_missing', 'Chocolatey is not installed on this computer'), availability: choice('not_ready', 'Not ready'),
  }),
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
    agent_ids: [] as number[], test_agent_ids: [] as number[], without_agent: [] as { equipment: { id: number; name: string }; is_test: boolean }[], computers, ...extra,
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

/** How one request of the seed was made; its jobs have its id as `batch_id`. */
export interface MockBatch { created_at?: string; created_by?: typeof OPERATOR; rule_id?: string | null; is_booking_override?: boolean; reason?: string }

const DEPLOYMENT_STATE = { running: 'Running', waiting: 'Waiting', failed: 'Failed', cancelled: 'Cancelled', succeeded: 'Succeeded' };
type Outcome = keyof typeof DEPLOYMENT_STATE;
const OUTCOMES = Object.keys(DEPLOYMENT_STATE) as Outcome[];
const outcome = (job: MockJob): Outcome => (job.state.value !== 'not_completed' ? job.state.value as Outcome : job.cancelled_by ? 'cancelled' : 'failed');
const worst = (jobs: MockJob[]) => OUTCOMES.find((state) => jobs.some((job) => outcome(job) === state)) ?? 'succeeded';

/**
 * Mocks the software endpoints. `jobs` is what the server knows: change it to let the work go on. `has` are the installed
 * versions by agent, `overview` replaces parts of the overview, and `managed` are the rules shown at a package.
 */
export async function mockSoftwareApi(page: Page, {
  catalog = {} as Record<string, unknown>,
  seed = [] as MockJob[],
  batches = {} as Record<string, MockBatch>,
  computers = COMPUTERS,
  overview = {} as Record<string, unknown>,
  managed = {} as Record<string, { id: string; version: string | null; scope: { value: string; label: string }; is_paused: boolean }[]>,
  has = {
    55: { '7zip': '23.1.0', git: '2.47.1', vscode: '1.95.0' },
    56: { '7zip': '24.8.0', git: '2.47.1' },
    57: { '7zip': '22.1.0' },
  } as Record<number, Record<string, string>>,
} = {}) {
  const jobs = [...seed];
  const writes: { body: BatchBody; key: string | null }[] = [];
  const retries: string[] = [];
  const requests: string[] = [];
  const paged = (rows: unknown[], params: URLSearchParams) => {
    const size = Number(params.get('page_size') ?? 50);
    const start = (Number(params.get('page') ?? 1) - 1) * size;
    return { data: rows.slice(start, start + size), meta: { pagination: { count: rows.length, next: null } } };
  };
  const list = (params: URLSearchParams, name: string) => params.get(name)?.split(',').filter(Boolean);
  const isOld = (agent: number, row: (typeof PACKAGES)[number]) => Boolean(has[agent]?.[row.name]) && has[agent][row.name] !== row.latest_version;
  const agents = computers.map((row) => row.agent_id);
  const countOld = (agent: number) => PACKAGES.filter((row) => isOld(agent, row)).length;

  const ownComputers = (id: string) => {
    const own = jobs.filter((row) => row.batch_id === id);
    return [...new Set(own.map((row) => row.agent_id))].map((agent) => {
      const rows = own.filter((row) => row.agent_id === agent);
      const state = worst(rows);
      return {
        agent_id: agent, equipment: rows[0].equipment, state: choice(state, DEPLOYMENT_STATE[state]),
        waits_for: state === 'waiting' ? rows.find((row) => row.waits_for)?.waits_for ?? null : null,
        booking_ends_at: computers.find((row) => row.agent_id === agent)?.booking_ends_at ?? null,
        completed_at: ['running', 'waiting'].includes(state) ? null : rows.at(-1)?.completed_at ?? null,
        jobs: rows,
      };
    });
  };
  const batch = (id: string) => {
    const own = jobs.filter((row) => row.batch_id === id);
    const rows = ownComputers(id);
    const state = worst(own);
    const changes = own.filter((row) => row.agent_id === own[0].agent_id);
    return {
      id, is_booking_override: false, reason: '', created_by: OPERATOR, created_at: '2026-12-21T10:00:00Z', rule_id: null, ...batches[id],
      state: choice(state, DEPLOYMENT_STATE[state]),
      changes: changes.map((row) => ({
        action: row.action, package_name: row.package_name, title: PACKAGES.find((item) => item.name === row.package_name)?.title ?? '', version: row.version,
      })),
      computer_count: rows.length,
      computer_counts: Object.fromEntries(OUTCOMES.map((value) => [value, rows.filter((row) => row.state.value === value).length])),
      equipment: rows.length === 1 ? rows[0].equipment : null,
      can_retry: own.some((row) => outcome(row) === 'failed'),
    };
  };
  const allBatches = () => [...new Set(jobs.map((row) => row.batch_id))].map(batch).sort((left, right) => right.created_at.localeCompare(left.created_at));
  const cancel = (job: MockJob) => Object.assign(job, {
    state: STATE.not_completed, can_cancel: false, cancelled_by: OPERATOR, completed_at: '2026-12-21T10:01:00Z', result_code: 'cancelled_by_operator',
  });

  await page.route('**/api/software-overview', (route) => {
    const count = (state: string) => computers.filter((row) => row.availability.value === state).length;
    const installed = PACKAGES.filter((row) => agents.some((agent) => has[agent]?.[row.name]));
    const old = PACKAGES.map((row) => ({ row, count: agents.filter((agent) => isOld(agent, row)).length })).filter((item) => item.count > 0);
    const failed = jobs.filter((job) => outcome(job) === 'failed');
    const failures = [...new Set(failed.map((job) => `${job.batch_id} ${job.package_name}`))].map((key) => {
      const rows = failed.filter((job) => `${job.batch_id} ${job.package_name}` === key);
      const [{ action, package_name, version, batch_id, result_detail, command }] = rows;
      return {
        action, package_name, version, batch_id, title: PACKAGES.find((item) => item.name === package_name)?.title ?? '',
        computer_count: rows.length, detail: command?.result_detail || result_detail,
      };
    });
    const notReady = computers.filter((row) => row.not_ready_reason);
    return route.fulfill({ json: { data: {
      packages: { total: PACKAGES.length, installed: installed.length, outdated: old.length },
      installations: { total: agents.reduce((sum, agent) => sum + Object.keys(has[agent] ?? {}).length, 0), outdated: old.reduce((sum, item) => sum + item.count, 0) },
      computers: { ready: count('ready'), offline: count('offline'), not_ready: count('not_ready') },
      outdated_computer_count: agents.filter(countOld).length,
      failed_computer_count: new Set(failed.map((job) => job.agent_id)).size,
      attention_count: failures.length + notReady.length,
      failures: failures.slice(0, 5),
      not_ready_computers: notReady.slice(0, 5).map((row) => ({ agent_id: row.agent_id, equipment: row.equipment, reason: row.not_ready_reason })),
      problem_rules: [],
      outdated_packages: old.sort((left, right) => right.count - left.count).slice(0, 5)
        .map(({ row, count: outdated_count }) => ({ id: row.id, name: row.name, title: row.title, latest_version: row.latest_version, outdated_count })),
      ...overview,
    } } });
  });
  await page.route('**/api/software-computers**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    requests.push(`computers?${params}`);
    const ids = list(params, 'agent_ids')?.map(Number);
    const wanted = PACKAGES.filter((row) => list(params, 'package_ids')?.includes(String(row.id)));
    const q = (params.get('q') ?? '').toLowerCase();
    const rows = computers.filter((row) => (
      (!ids || ids.includes(row.agent_id)) && row.equipment.name.toLowerCase().includes(q)
      && (!params.get('availability') || row.availability.value === params.get('availability'))
      && (params.get('is_outdated') !== 'true' || (wanted.length
        ? wanted.some((item) => has[row.agent_id]?.[item.name] !== item.latest_version)
        : countOld(row.agent_id) > 0))
    )).map((row) => ({
      ...row, installed_count: Object.keys(has[row.agent_id] ?? {}).length, outdated_count: countOld(row.agent_id),
      versions: wanted.filter((item) => has[row.agent_id]?.[item.name]).map((item) => ({ package_id: item.id, version: has[row.agent_id][item.name] })),
    }));
    return route.fulfill({ json: paged(rows, params) });
  });
  await page.route('**/api/software-catalog', (route) => route.fulfill({
    json: { data: { is_configured: true, synced_at: '2026-12-21T09:00:00Z', error_code: '', ...catalog } },
  }));
  await page.route('**/api/software-packages**', (route) => {
    const url = new URL(route.request().url());
    const id = Number(/\/software-packages\/(\d+)/.exec(url.pathname)?.[1]);
    if (id) return route.fulfill({ json: { data: PACKAGES.find((row) => row.id === id) } });
    requests.push(`packages?${url.searchParams}`);
    const ids = list(url.searchParams, 'agent_ids')?.map(Number);
    const compared = ids ?? agents;
    const presence = url.searchParams.get('presence');
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    const rows = PACKAGES.filter((row) => `${row.name} ${row.title}`.toLowerCase().includes(q)).filter((row) => {
      const count = compared.filter((agent) => has[agent]?.[row.name]).length;
      if (presence === 'installed') return count > 0;
      if (presence === 'not_installed') return ids ? count < ids.length : count === 0;
      return presence !== 'update_available' || compared.some((agent) => isOld(agent, row));
    }).map((row) => ({
      ...row, versions: undefined,
      installed_count: agents.filter((agent) => has[agent]?.[row.name]).length,
      outdated_count: agents.filter((agent) => isOld(agent, row)).length,
      rules: managed[row.name] ?? [],
      computers: (ids ?? []).filter((agent) => has[agent]?.[row.name]).map((agent) => ({ agent_id: agent, version: has[agent][row.name], has_update: isOld(agent, row) })),
    }));
    return route.fulfill({ json: paged(rows, url.searchParams) });
  });
  await page.route('**/api/software-batches**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const [, id, part, action] = url.pathname.replace(/^.*\/api\/software-batches/, '').split('/');
    if (!id && request.method() === 'POST') {
      const body = request.postDataJSON() as BatchBody;
      writes.push({ body, key: request.headers()['idempotency-key'] ?? null });
      const added = `b-${writes.length}`;
      batches[added] = { is_booking_override: body.is_booking_override ?? false, reason: body.reason ?? '', created_at: `2026-12-21T1${writes.length}:00:00Z` };
      for (const agent of body.agent_ids) {
        body.changes.forEach((change, index) => jobs.push(softwareJob(`${added}-${agent}-${index}`, agent, change.package_name, {
          batch_id: added,
          version: change.version ?? '',
          action: choice(change.action, change.action === 'install_software' ? 'Install software' : 'Remove software'),
        })));
      }
      return route.fulfill({ status: 201, json: { data: batch(added) } });
    }
    if (!id) {
      requests.push(`batches?${url.searchParams}`);
      const states = list(url.searchParams, 'states');
      const origin = url.searchParams.get('origin');
      const q = (url.searchParams.get('q') ?? '').toLowerCase();
      return route.fulfill({ json: paged(allBatches().filter((row) => (
        (!states || states.includes(row.state.value)) && (!origin || (origin === 'rule') === (row.rule_id !== null))
        && [...row.changes.map((change) => `${change.title} ${change.package_name}`), ...ownComputers(row.id).map((item) => item.equipment.name)].join(' ').toLowerCase().includes(q)
      )), url.searchParams) });
    }
    if (part === 'computers') return route.fulfill({ json: paged(ownComputers(id), url.searchParams) });
    if (action === 'cancel') jobs.filter((row) => row.batch_id === id && row.can_cancel).forEach(cancel);
    if (action === 'retry') {
      retries.push(id);
      const again = `${id}-again`;
      batches[again] = { created_at: '2026-12-21T19:00:00Z' };
      jobs.push(...jobs.filter((row) => row.batch_id === id && outcome(row) === 'failed').map((row) => softwareJob(`${row.id}-again`, row.agent_id, row.package_name, {
        batch_id: again, version: row.version, action: row.action,
      })));
      return route.fulfill({ json: { data: batch(again) } });
    }
    return route.fulfill({ json: { data: batch(id) } });
  });
  return { jobs, writes, retries, requests, has };
}
