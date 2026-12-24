import test from 'node:test';
import assert from 'node:assert/strict';
import { WINDOW_ROWS, rowWindow, windowParts } from './sheetWindow.ts';

const height = (parts: ReturnType<typeof windowParts>) => parts.reduce((sum, part) => sum + (part.kind === 'gap' ? part.rows : 1), 0);

test('a short sheet is rendered whole', () => {
  assert.deepEqual(rowWindow(900, 600, 32, WINDOW_ROWS), { start: 0, end: WINDOW_ROWS });
  assert.equal(windowParts(3, { start: 0, end: 3 }).length, 3);
  assert.deepEqual(windowParts(0, { start: 0, end: 0 }), []);
});

test('a long sheet renders the visible rows and keeps the height of the rest', () => {
  const window = rowWindow(200 * 32, 640, 32, 480);
  assert.ok(window.start <= 200 && window.end >= 220);
  assert.ok(window.end - window.start < 70);
  const parts = windowParts(480, window);
  assert.equal(height(parts), 480);
  assert.equal(parts[0].kind, 'gap');
  assert.equal(parts.at(-1)?.kind, 'gap');
  assert.deepEqual(rowWindow(1_000_000, 640, 32, 480), { start: 480, end: 480 });
});

test('the row being edited stays rendered in its place when it is scrolled away', () => {
  const parts = windowParts(480, { start: 200, end: 240 }, [3, 210, -1, 480]);
  assert.deepEqual(parts.slice(0, 3), [
    { kind: 'gap', from: 0, rows: 3 },
    { kind: 'row', index: 3 },
    { kind: 'gap', from: 4, rows: 196 },
  ]);
  assert.equal(height(parts), 480);
  assert.equal(parts.filter((part) => part.kind === 'row' && part.index === 210).length, 1);
});
