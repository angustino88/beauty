import assert from 'node:assert/strict';
import test from 'node:test';
import { cardPosition, isOnScreen, pointerOffset, spotlightBox } from './placement.ts';

const desktop = { width: 1280, height: 800 };
const card = { width: 360, height: 200 };

test('the card sits below a target near the top', () => {
  const position = cardPosition({ top: 60, left: 400, width: 200, height: 40 }, card, desktop);
  assert.equal(position.top, 112);
  assert.equal(position.left, 320);
  assert.equal(position.side, 'bottom');
});

test('the card goes above a target near the bottom', () => {
  const position = cardPosition({ top: 700, left: 400, width: 200, height: 40 }, card, desktop);
  assert.equal(position.top, 700 - 12 - 200);
});

test('the card goes beside a tall target', () => {
  const position = cardPosition({ top: 40, left: 0, width: 260, height: 740 }, card, desktop);
  assert.equal(position.left, 272);
});

test('the card stays inside the screen', () => {
  const position = cardPosition({ top: 60, left: 1250, width: 30, height: 30 }, card, desktop);
  assert.ok(position.left + card.width <= desktop.width - 12);
});

test('no target centres the card; a phone docks it at the bottom', () => {
  assert.deepEqual(cardPosition(null, card, desktop), { top: 300, left: 460, side: 'none' });
  const phone = { width: 390, height: 800 };
  assert.equal(cardPosition({ top: 60, left: 10, width: 100, height: 40 }, card, phone).top, 800 - 200 - 12);
});

test('the spotlight hole is padded and clipped to the screen', () => {
  assert.deepEqual(spotlightBox({ top: 100, left: 100, width: 50, height: 20 }, desktop), { top: 94, left: 94, width: 62, height: 32 });
  const tall = spotlightBox({ top: -200, left: 10, width: 100, height: 2000 }, desktop);
  assert.equal(tall.top, 4);
  assert.equal(tall.top + tall.height, 796);
});

test('hidden or off-screen targets do not count', () => {
  assert.equal(isOnScreen(null, desktop), false);
  assert.equal(isOnScreen({ top: 0, left: 0, width: 0, height: 10 }, desktop), false);
  assert.equal(isOnScreen({ top: 0, left: -300, width: 260, height: 600 }, desktop), false);
  assert.equal(isOnScreen({ top: 10, left: 10, width: 10, height: 10 }, desktop), true);
});

test('the pointer faces the spotlight and avoids the corners', () => {
  const hole = { top: 60, left: 400, width: 200, height: 40 };
  const placement = cardPosition(hole, card, desktop);
  assert.equal(pointerOffset(placement, hole, card), 180);
  const corner = { top: 60, left: 0, width: 20, height: 20 };
  assert.equal(pointerOffset(cardPosition(corner, card, desktop), corner, card), 20);
  assert.equal(pointerOffset(cardPosition(null, card, desktop), null, card), null);
});

test('a phone card moves above a control in the bottom dock', () => {
  const phone = { width: 390, height: 800 };
  const dock = { top: 740, left: 290, width: 90, height: 50 };
  assert.deepEqual(cardPosition(dock, card, phone), { top: 740 - 12 - 200, left: 15, side: 'top' });
});
