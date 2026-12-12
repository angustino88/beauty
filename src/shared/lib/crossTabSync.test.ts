import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIncomingCrossTabEnvelope } from './crossTabSync.ts';

test('parseIncomingCrossTabEnvelope ignores self-originated messages and malformed payloads', () => {
  assert.equal(
    parseIncomingCrossTabEnvelope({ senderId: 'tab-1', event: { type: 'logout' } }, 'tab-1'),
    null,
  );
  assert.equal(parseIncomingCrossTabEnvelope(null, 'tab-1'), null);
  assert.equal(
    parseIncomingCrossTabEnvelope({ senderId: 'tab-2', event: { type: 'theme', theme: 'neon' } }, 'tab-1'),
    null,
  );
});

test('parseIncomingCrossTabEnvelope accepts valid theme and logout events from sibling tabs', () => {
  assert.deepEqual(
    parseIncomingCrossTabEnvelope(
      { senderId: 'tab-2', event: { type: 'theme', theme: 'dark' } },
      'tab-1',
    ),
    { type: 'theme', theme: 'dark' },
  );
  assert.deepEqual(
    parseIncomingCrossTabEnvelope({ senderId: 'tab-2', event: { type: 'logout' } }, 'tab-1'),
    { type: 'logout' },
  );
});
