import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BenchSetupCheckRead } from '@/shared/api/generated/api';
import { connectionFix, lineText, missingLinks, setupProgress, setupSummary } from './setupCheck.ts';

const unit = (id: number, sku: string) => ({ id, sku, name: sku, kind: { id: 1, name: 'Kind' }, product_model: null });
const line = (position: number, over: Partial<BenchSetupCheckRead['lines'][number]> = {}, optional = false): BenchSetupCheckRead['lines'][number] => ({
  item: { id: position, position, label: `Line ${position}`, quantity: 1, is_optional: optional, category: null, kind: null, type: null, manufacturer: null, product_model: null, criteria: '' },
  status: 'on_bench', missing: 0, on_bench: [unit(position + 10, `U-${position}`)], connected: [], ready: [], ready_count: 0, with_problems: [], with_problems_count: 0, ...over,
});
const wire = (status: string, without = [unit(11, 'U-1')], optional = false): BenchSetupCheckRead['connections'][number] => ({
  connection: { id: 1, source_position: 0, target_position: 1, connection_type: { value: 'power', label: 'DC power' }, is_optional: optional },
  status: { value: status, label: status }, units_without: without,
});
const check = (over: Partial<BenchSetupCheckRead>): BenchSetupCheckRead => ({
  template: { id: 1, name: 'Setup' }, bench: null, is_ready: true, is_connected: true, lines: [line(0), line(1)], connections: [], ...over,
});

test('the badge counts what is open and ignores what is optional', () => {
  assert.deepEqual(setupSummary(check({ connections: [wire('present', [])] })), { isComplete: true, label: 'Setup complete' });
  assert.equal(setupSummary(check({ is_connected: false, connections: [wire('missing')] })).label, '1 connection missing');
  const open = check({ is_connected: false, lines: [line(0, { status: 'short', on_bench: [] }), line(1, { status: 'available', on_bench: [] }, true)] });
  assert.equal(setupSummary(open).label, '1 unit line open');
});

test('a line names what is there and where the rest can come from', () => {
  assert.deepEqual(lineText(line(0, { connected: [unit(5, 'PC-14')], on_bench: [] })), { state: 'good', detail: 'PC-14 (connected from another place)' });
  assert.equal(lineText(line(0, { status: 'available', on_bench: [], ready_count: 3 })).detail, '1 missing · 3 available to add');
  assert.deepEqual(lineText(line(0, { status: 'short', on_bench: [], missing: 1 }, true)), { state: 'idle', detail: '1 missing · 1 unit not available' });
});

test('the fix fills in the only possible supply, and leaves a choice open', () => {
  assert.deepEqual(connectionFix(check({}), wire('missing')), { source_id: 10, target_id: 11, connection_type: 'power' });
  const two = check({ lines: [line(0, { connected: [unit(20, 'PSU-2')] }), line(1)] });
  assert.equal(connectionFix(two, wire('missing')).source_id, undefined);
});

test('progress counts required lines and connections only', () => {
  const partly = check({ lines: [line(0), line(1, { status: 'short', on_bench: [] }), line(2, { status: 'short', on_bench: [] }, true)], connections: [wire('missing'), wire('present', [], true)] });
  assert.deepEqual(setupProgress(partly), { done: 1, total: 3 });
});

test('a missing connection starts at the only candidate, or at a placeholder for its line', () => {
  const known = missingLinks(check({ connections: [wire('missing', [unit(11, 'U-1'), unit(12, 'U-2')])] }));
  assert.deepEqual(known.map(({ key, sourceId, targetId }) => [key, sourceId, targetId]), [['1-11', 10, 11], ['1-12', 10, 12]]);
  const [open] = missingLinks(check({ lines: [line(0, { status: 'short', on_bench: [] }), line(1)], connections: [wire('missing')] }));
  assert.deepEqual([open.sourceId, open.sourceName, open.hasCandidates], [undefined, 'Line 0', false]);
  assert.deepEqual(missingLinks(check({ connections: [wire('present', []), wire('missing', undefined, true)] })), []);
});
