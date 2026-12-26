import assert from 'node:assert/strict';
import test from 'node:test';
import type { ChatMessageUI } from './types/chat.ts';
import { mangoMoment, mangoStep, nextLink, restAfterActivity } from './mangoMoment.ts';

const message = (id: string, sender: 'user' | 'bot', isComplete?: boolean): ChatMessageUI => ({
  id, sender, text: id, timestamp: new Date(0), isComplete,
});
const connected = { status: 'connected', isThinking: false, messages: [], rest: 'awake', link: 'steady' } as const;

test('knocks while connecting and greets once connected, without waving again for the welcome message', () => {
  assert.equal(mangoMoment({ ...connected, status: 'connecting' }).acts[0], 'knock');
  const hello = mangoMoment(connected);
  assert.equal(hello.acts[0], 'wave');
  assert.equal(mangoMoment({ ...connected, messages: [message('b1', 'bot')] }).key, hello.key);
});

test('only the waits repeat, and a lost chat or a nap holds still', () => {
  const then = (state: Partial<Parameters<typeof mangoMoment>[0]>) => mangoMoment({ ...connected, ...state }).then;
  assert.equal(then({ status: 'connecting' }), 'repeat');
  assert.equal(then({ isThinking: true }), 'repeat');
  assert.equal(then({ status: 'error' }), 'hold');
  assert.equal(then({ rest: 'asleep' }), 'hold');
  assert.equal(then({}), 'breathe');
  assert.equal(then({ messages: [message('u1', 'user'), message('b1', 'bot', true)] }), 'breathe');
});

test('a long reply goes from working to searching to foot tapping, then starts over', () => {
  const thinking = mangoMoment({ ...connected, isThinking: true });
  const shown = Array.from({ length: thinking.acts.length + 1 }, (_, step) => mangoStep(thinking, step).anim);
  assert.deepEqual(shown.filter((anim, step) => anim !== shown[step - 1]), ['working', 'search', 'tapFoot', 'working']);
});

test('after a moment Mango rests and breathes in turn; a held moment keeps its last picture', () => {
  const hello = mangoMoment(connected);
  assert.deepEqual([0, 1, 2, 3].map((step) => mangoStep(hello, step)), [
    { anim: 'wave' }, { anim: 'idle', rest: true }, { anim: 'idle' }, { anim: 'idle', rest: true },
  ]);
  assert.deepEqual(mangoStep(mangoMoment({ ...connected, rest: 'asleep' }), 5), { anim: 'sleep' });
});

test('a chat that comes back gets its plug pushed in, until the person asks something', () => {
  const idle = { asking: false };
  assert.equal(nextLink('steady', { status: 'connecting', ...idle }), 'steady');
  assert.equal(nextLink('steady', { status: 'connected', ...idle }), 'steady');
  assert.equal(nextLink('steady', { status: 'error', ...idle }), 'lost');
  assert.equal(nextLink('lost', { status: 'connecting', ...idle }), 'lost');
  assert.equal(nextLink('lost', { status: 'connected', ...idle }), 'back');
  assert.equal(nextLink('back', { status: 'connected', ...idle }), 'back');
  assert.equal(nextLink('back', { status: 'connected', asking: true }), 'steady');

  assert.equal(mangoMoment({ ...connected, status: 'connecting', link: 'lost' }).acts[0], 'plugLook');
  const done = [message('u1', 'user'), message('b1', 'bot', true)];
  assert.equal(mangoMoment({ ...connected, link: 'back', messages: done }).acts[0], 'pushIn');
});

test('an error followed by the socket closing is one moment, even with a reply pending', () => {
  const error = mangoMoment({ ...connected, status: 'error', isThinking: true });
  assert.equal(error.acts[0], 'plug');
  assert.deepEqual(mangoMoment({ ...connected, status: 'disconnected' }), error);
});

test('each reply restarts the listening pose and a resolved request gets a cheer', () => {
  const asked = [message('u1', 'user'), message('b1', 'bot')];
  const first = mangoMoment({ ...connected, messages: asked });
  const second = mangoMoment({ ...connected, messages: [...asked, message('b2', 'bot')] });
  assert.equal(first.acts[0], 'idle');
  assert.notEqual(first.key, second.key);
  assert.equal(mangoMoment({ ...connected, messages: [...asked, message('b2', 'bot', true)] }).acts[0], 'cheer');
  assert.equal(mangoMoment({ ...connected, messages: [...asked, message('b2', 'bot', true), message('u2', 'user')] }).acts[0], 'idle');
});

test('typing wakes a sleeping Mango and keeps it awake; a message goes straight to its own moment', () => {
  assert.equal(restAfterActivity('awake', true), 'awake');
  assert.equal(restAfterActivity('asleep', true), 'woken');
  assert.equal(restAfterActivity('woken', true), 'woken');
  assert.equal(restAfterActivity('asleep', false), 'awake');
  assert.equal(mangoMoment({ ...connected, rest: 'asleep', isThinking: true }).acts[0], 'working');
});
