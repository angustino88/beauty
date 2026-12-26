import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChatMessageUI } from './types/chat.ts';
import { mangoMoment, restAfterActivity } from './mangoMoment.ts';

const message = (id: string, sender: 'user' | 'bot', isComplete?: boolean): ChatMessageUI => ({
  id, sender, text: id, timestamp: new Date(0), isComplete,
});
const connected = { status: 'connected', isThinking: false, messages: [], rest: 'awake' } as const;

test('knocks while connecting and greets once connected, without waving again for the welcome message', () => {
  assert.equal(mangoMoment({ ...connected, status: 'connecting' }).anim, 'knock');
  const hello = mangoMoment(connected);
  assert.equal(hello.anim, 'wave');
  assert.equal(mangoMoment({ ...connected, messages: [message('b1', 'bot')] }).key, hello.key);
});

test('only the waits loop', () => {
  assert.equal(mangoMoment({ ...connected, status: 'connecting' }).repeat, true);
  assert.equal(mangoMoment({ ...connected, isThinking: true }).repeat, true);
  for (const moment of [
    mangoMoment(connected),
    mangoMoment({ ...connected, status: 'error' }),
    mangoMoment({ ...connected, rest: 'asleep' }),
    mangoMoment({ ...connected, messages: [message('u1', 'user'), message('b1', 'bot', true)] }),
  ]) assert.equal(moment.repeat, undefined, moment.key);
});

test('an error followed by the socket closing is one moment, even with a reply pending', () => {
  const error = mangoMoment({ ...connected, status: 'error', isThinking: true });
  assert.equal(error.anim, 'plug');
  assert.deepEqual(mangoMoment({ ...connected, status: 'disconnected' }), error);
});

test('each reply restarts the listening pose and a resolved request gets a cheer', () => {
  const asked = [message('u1', 'user'), message('b1', 'bot')];
  const first = mangoMoment({ ...connected, messages: asked });
  const second = mangoMoment({ ...connected, messages: [...asked, message('b2', 'bot')] });
  assert.equal(first.anim, 'idle');
  assert.notEqual(first.key, second.key);
  assert.equal(mangoMoment({ ...connected, messages: [...asked, message('b2', 'bot', true)] }).anim, 'cheer');
  assert.equal(mangoMoment({ ...connected, messages: [...asked, message('b2', 'bot', true), message('u2', 'user')] }).anim, 'idle');
});

test('typing wakes a sleeping Mango and keeps it awake; a message goes straight to its own moment', () => {
  assert.equal(restAfterActivity('awake', true), 'awake');
  assert.equal(restAfterActivity('asleep', true), 'woken');
  assert.equal(restAfterActivity('woken', true), 'woken');
  assert.equal(restAfterActivity('asleep', false), 'awake');
  assert.equal(mangoMoment({ ...connected, rest: 'asleep', isThinking: true }).anim, 'working');
});
