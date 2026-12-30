import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BenchSetupTemplateRead } from '@/shared/api/generated/api';
import { draftOf, draftProblems, draftSchematic, emptyConnection, emptyLine, lineName, toTemplateWrite, withCriterion, withoutLine } from './templateDraft.ts';

const item = (position: number, label: string, kind: string) => ({
  id: 100 + position, position, label, quantity: 1, is_optional: false, category: { id: 1, name: 'Equipment' },
  kind: { id: 10 + position, name: kind }, type: null, manufacturer: null, product_model: null, criteria: kind,
});
const wire = (id: number, source: number, target: number, value: string) => ({
  id, source_position: source, target_position: target, connection_type: { value, label: value }, is_optional: false,
});
const template: BenchSetupTemplateRead = {
  id: 1, name: 'ECU debugging', description: '', bench_type: null, is_active: true, created_at: '', updated_at: '',
  items: [item(1, '', 'Debugger'), item(0, 'PC', 'Computer'), item(2, 'ECU', 'Sample')],
  connections: [wire(1, 0, 1, 'usb'), wire(2, 1, 2, 'debug')],
};

test('saving an unchanged template sends the same lines and connections', () => {
  const body = toTemplateWrite(draftOf(template));
  assert.deepEqual(body.items.map(({ kind_id }) => kind_id), [10, 11, 12]);
  assert.deepEqual(body.connections, [
    { source_position: 0, target_position: 1, connection_type: 'usb', is_optional: false },
    { source_position: 1, target_position: 2, connection_type: 'debug', is_optional: false },
  ]);
});

test('removing a line removes its connections and moves the others to the new positions', () => {
  const draft = draftOf(template);
  const body = toTemplateWrite(withoutLine(draft, draft.lines[0].key));
  assert.deepEqual(body.connections, [{ source_position: 0, target_position: 1, connection_type: 'debug', is_optional: false }]);
  assert.deepEqual(toTemplateWrite(withoutLine(draft, draft.lines[1].key)).connections, []);
});

test('a wider criterion clears the narrower ones', () => {
  const [, line] = draftOf(template).lines;
  assert.deepEqual(withCriterion(line, 'category', { id: 2, name: 'Power' }).criteria, { category: { id: 2, name: 'Power' } });
  assert.deepEqual(withCriterion(line, 'kind', undefined).criteria, { category: { id: 1, name: 'Equipment' } });
});

test('says what stops the save', () => {
  const draft = draftOf(null);
  assert.equal(draftProblems(draft).length, 2);
  const full = draftOf(template);
  assert.deepEqual(draftProblems(full), []);
  const [first] = full.connections;
  const bad = [...full.connections, { ...first, key: 'x' }, { ...first, key: 'y', target: first.source }, emptyConnection()];
  assert.deepEqual(draftProblems({ ...full, connections: bad }), [
    'Connection 3 is listed twice.',
    'Connection 4: choose two different lines.',
    'Connection 5: choose both lines and the type.',
  ]);
});

test('a line without a label is called by its narrowest criterion', () => {
  const { lines } = draftOf(template);
  assert.deepEqual(lines.map(lineName), ['PC', 'Debugger', 'ECU']);
  assert.equal(lineName({ ...lines[0], label: '', criteria: {} }, 0), 'Line 1');
});

test('the diagram of a draft leaves out what is not filled in yet', () => {
  const draft = draftOf(template);
  const full = draftSchematic(draft);
  assert.deepEqual(full.lines.map(({ name }) => name), ['PC', 'Debugger', 'ECU']);
  assert.deepEqual(full.links.map(({ sourceId, targetId, type }) => [sourceId, targetId, type.label]), [[0, 1, 'USB'], [1, 2, 'Debug (JTAG/SWD)']]);
  const blank = emptyLine();
  const started = { ...draft, lines: [...draft.lines, blank], connections: [...draft.connections, emptyConnection(), { ...emptyConnection(), source: draft.lines[0].key, target: blank.key, type: 'usb' as const }] };
  assert.deepEqual(draftSchematic(started), full);
});
