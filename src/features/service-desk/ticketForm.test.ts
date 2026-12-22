import assert from 'node:assert/strict';
import test from 'node:test';
import { createSubmissionKeys, toFormAnswers } from './ticketForm.ts';

test('a retry of the same values reuses the key and changed values get a new one', () => {
  let count = 0;
  const keys = createSubmissionKeys(() => `key-${(count += 1)}`);
  assert.equal(keys.keyFor({ subject: 'a' }), 'key-1');
  assert.equal(keys.keyFor({ subject: 'a' }), 'key-1');
  assert.equal(keys.keyFor({ subject: 'b' }), 'key-2');
  keys.reset();
  assert.equal(keys.keyFor({ subject: 'b' }), 'key-3');
});

test('answers keep only the template questions and drop blanks', () => {
  const questions = [{ key: 'why' }, { key: 'seats' }, { key: 'agreed' }, { key: 'site' }];
  assert.deepEqual(
    toFormAnswers(questions, { why: ' work ', seats: 0, agreed: false, site: '  ', other: 'x' }),
    { why: 'work', seats: 0, agreed: false },
  );
  assert.deepEqual(toFormAnswers(questions, undefined), {});
});
