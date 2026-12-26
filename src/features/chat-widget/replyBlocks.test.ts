import assert from 'node:assert/strict';
import test from 'node:test';
import { replyBlocks } from './replyBlocks.ts';

test('a booking to confirm becomes a line of text and its facts', () => {
  assert.deepEqual(replyBlocks([
    'Please check and confirm.', '', 'Please confirm this booking:',
    '• Bench: RF Bench 7 (Room 101 / Station A)', '• When: Tue 16 Dec 14:00–16:00',
  ].join('\n')), [
    { kind: 'text', text: 'Please check and confirm.\n\nPlease confirm this booking:' },
    { kind: 'facts', items: [
      { label: 'Bench', value: 'RF Bench 7 (Room 101 / Station A)' },
      { label: 'When', value: 'Tue 16 Dec 14:00–16:00' },
    ] },
  ]);
});

test('a list where one line has no label stays a plain list', () => {
  assert.deepEqual(replyBlocks('Free now:\n• RF Bench 7\n• Bench: 8'), [
    { kind: 'text', text: 'Free now:' },
    { kind: 'list', items: ['RF Bench 7', 'Bench: 8'] },
  ]);
  assert.deepEqual(replyBlocks('• Tue 16 Dec 14:00–16:00, RF Bench 7'), [
    { kind: 'list', items: ['Tue 16 Dec 14:00–16:00, RF Bench 7'] },
  ]);
});

test('the source of an answer is its own block, also in Vietnamese', () => {
  assert.deepEqual(replyBlocks('Visitors need an escort.\n\nSource: Lab handbook, Visitors'), [
    { kind: 'text', text: 'Visitors need an escort.' },
    { kind: 'source', text: 'Source: Lab handbook, Visitors' },
  ]);
  assert.deepEqual(replyBlocks('Nguồn: Sổ tay, trang 12'), [{ kind: 'source', text: 'Nguồn: Sổ tay, trang 12' }]);
});

test('other text is kept as it is', () => {
  assert.deepEqual(replyBlocks('Hi Alex!\nWhat do you need?'), [{ kind: 'text', text: 'Hi Alex!\nWhat do you need?' }]);
  assert.deepEqual(replyBlocks(''), []);
});
