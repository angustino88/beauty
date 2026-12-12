import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeLoafEntry } from './webVitals.ts';

test('summarizeLoafEntry filters frames below 50ms and ranks slowest offending scripts', () => {
  assert.equal(summarizeLoafEntry({ duration: 32 }, '/dashboard'), null);

  const summary = summarizeLoafEntry(
    {
      duration: 142.6,
      blockingDuration: 92.4,
      scripts: [
        { sourceURL: 'https://app/a.js', invoker: 'click', duration: 5 },
        { sourceURL: 'https://app/table.js', invoker: 'EventTarget.dispatchEvent', duration: 64.2 },
        { sourceURL: 'https://app/chart.js', invoker: 'RAF', duration: 28.1 },
      ],
    },
    '/lab-equipment/computing',
  );

  assert.ok(summary);
  assert.equal(summary.duration, 143);
  assert.equal(summary.blockingDuration, 92);
  assert.equal(summary.path, '/lab-equipment/computing');
  assert.equal(summary.scripts.length, 2);
  assert.equal(summary.scripts[0].sourceURL, 'https://app/table.js');
  assert.equal(summary.scripts[0].duration, 64);
});
