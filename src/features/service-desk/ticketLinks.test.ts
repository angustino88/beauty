import test from 'node:test';
import assert from 'node:assert/strict';
import type { TicketLinkRead, TicketResourceLinkRead } from '@/shared/api/generated/api';
import {
  groupTicketLinks,
  linkedTicketKeys,
  partitionResourceLinks,
  resourceBadge,
  resourceLinkLabel,
  splitTicketRefName,
  toResourceOption,
} from './ticketLinks.ts';

const link = (id: number, label: string, name: string, linkType = 'blocks'): TicketLinkRead => ({
  id,
  link_type: { value: linkType, label: linkType },
  direction: 'outgoing',
  label,
  ticket: { id: id + 100, name },
  created_at: '2026-12-01T10:00:00Z',
});

const user = { id: 1, username: 'agent', display_name: 'Agent' };
const resourceLink = (id: number, isActive: boolean, code = ''): TicketResourceLinkRead => ({
  id,
  resource: { id: String(id), name: `Microscope ${id}`, type: 'equipment' },
  snapshot: code ? { code } : {},
  is_active: isActive,
  linked_at: '2026-12-01T10:00:00Z',
  linked_by: user,
  unlinked_by: null,
  badge: '',
});

test('splitTicketRefName separates key and subject at the first ": "', () => {
  assert.deepEqual(splitTicketRefName('SUP-000012: Scope: no power'), {
    key: 'SUP-000012',
    subject: 'Scope: no power',
  });
  assert.deepEqual(splitTicketRefName('SUP-000012'), { key: 'SUP-000012', subject: '' });
});

test('groupTicketLinks groups by wording in first-seen order and capitalizes it', () => {
  const groups = groupTicketLinks([
    link(1, 'blocks', 'SUP-1: A'),
    link(2, 'is blocked by', 'SUP-2: B'),
    link(3, 'blocks', 'SUP-3: C'),
  ]);
  assert.deepEqual(
    groups.map((g) => [g.label, g.links.map((l) => l.id)]),
    [
      ['Blocks', [1, 3]],
      ['Is blocked by', [2]],
    ],
  );
});

test('groupTicketLinks falls back to the link type label', () => {
  assert.equal(groupTicketLinks([link(1, '', 'SUP-1: A', 'relates to')])[0].label, 'Relates to');
});

test('linkedTicketKeys hides only links the API would refuse for the chosen type', () => {
  const links = [
    link(1, 'blocks', 'SUP-1: A', 'blocks'),
    { ...link(2, 'is blocked by', 'SUP-2: B', 'blocks'), direction: 'incoming' },
    { ...link(3, 'relates to', 'SUP-3: C', 'relates_to'), direction: 'incoming' },
  ];
  assert.deepEqual([...linkedTicketKeys(links, 'blocks')], ['SUP-1']);
  assert.deepEqual([...linkedTicketKeys(links, 'relates_to')], ['SUP-3']);
  assert.deepEqual([...linkedTicketKeys(links, 'duplicates')], []);
});

test('resourceBadge labels changed resources and ignores the rest', () => {
  assert.equal(resourceBadge('deleted')?.label, 'Deleted');
  assert.equal(resourceBadge('archived')?.label, 'Archived');
  assert.equal(resourceBadge(''), null);
  assert.equal(resourceBadge('unlinked'), null);
  assert.equal(resourceBadge(undefined), null);
});

test('partitionResourceLinks keeps unlinked rows out of the active list', () => {
  const { active, history } = partitionResourceLinks([
    resourceLink(1, true),
    resourceLink(2, false),
    { ...resourceLink(3, true), is_active: undefined },
  ]);
  assert.deepEqual(active.map((l) => l.id), [1, 3]);
  assert.deepEqual(history.map((l) => l.id), [2]);
});

test('resourceLinkLabel adds the snapshot code when it differs from the name', () => {
  assert.equal(resourceLinkLabel(resourceLink(1, true, 'EQ-0042')), 'Microscope 1 (EQ-0042)');
  assert.equal(resourceLinkLabel(resourceLink(1, true)), 'Microscope 1');
});

test('toResourceOption uses the string id and shows the SKU', () => {
  assert.deepEqual(toResourceOption({ id: 42, name: 'Bench A', sku: 'BN-1' }), {
    value: '42',
    label: 'Bench A (BN-1)',
  });
  assert.deepEqual(toResourceOption({ id: 7, name: 'Room 1', sku: 'Room 1' }), { value: '7', label: 'Room 1' });
  assert.deepEqual(toResourceOption({ id: 8, name: 'L', sku: null }), { value: '8', label: 'L' });
});
