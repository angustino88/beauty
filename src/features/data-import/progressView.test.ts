import assert from 'node:assert/strict';
import test from 'node:test';
import { describeImportProgress } from './progressView.ts';
import type { ImportProgress } from './types.ts';

function snapshot(overrides: Partial<ImportProgress> = {}): ImportProgress {
  return {
    progressKey: 'key',
    status: 'running',
    phase: 'processing',
    percent: 6,
    currentSheet: 'Departments',
    processedRows: 36,
    totalRows: 3169,
    completedSheets: 0,
    totalSheets: 21,
    message: 'Checking Departments (36 / 3,169 rows)...',
    updatedAt: '2026-12-21T08:00:00Z',
    ...overrides,
  };
}

test('a running check shows the sheet, the percentage and each count once', () => {
  const view = describeImportProgress(snapshot(), 'check', 'sample.xlsx');
  assert.equal(view.tone, 'active');
  assert.equal(view.title, 'Checking sample.xlsx');
  assert.equal(view.detail, 'Reading the Departments sheet');
  assert.equal(view.percent, 6);
  assert.equal(view.rows, '36 of 3,169 rows');
  assert.equal(view.sheets, 'Sheet 1 of 21');
  // The server message repeats the row count, so the card does not show it.
  assert.ok(!view.detail.includes('3,169'));
});

test('before the server knows the counts the bar has no value', () => {
  const view = describeImportProgress(
    snapshot({ phase: 'reading', percent: 1, currentSheet: null, processedRows: 0, totalRows: 0, totalSheets: 0 }),
    'apply',
    'sample.xlsx',
  );
  assert.equal(view.title, 'Importing sample.xlsx');
  assert.equal(view.percent, null);
  assert.equal(view.rows, null);
  assert.equal(view.sheets, null);
});

test('no snapshot yet reads as the upload starting', () => {
  const view = describeImportProgress(null, 'check', undefined);
  assert.equal(view.title, 'Checking workbook');
  assert.equal(view.percent, null);
});

test('waiting for another import has its own tone and no counts', () => {
  const view = describeImportProgress(snapshot({ phase: 'waiting_lock' }), 'apply', 'sample.xlsx');
  assert.equal(view.tone, 'waiting');
  assert.equal(view.title, 'Waiting to import');
  assert.equal(view.percent, null);
  assert.equal(view.rows, null);
});

test('finalizing says what is being saved', () => {
  const view = describeImportProgress(snapshot({ phase: 'finalizing', percent: 98 }), 'apply', 'sample.xlsx');
  assert.equal(view.detail, 'Saving the changes');
  assert.equal(view.percent, 98);
});

test('a finished run fills the bar and the counts', () => {
  const view = describeImportProgress(snapshot({ status: 'completed', phase: 'completed', percent: 99 }), 'check', 'a.xlsx');
  assert.equal(view.tone, 'done');
  assert.equal(view.percent, 100);
  assert.equal(view.rows, '3,169 of 3,169 rows');
  assert.equal(view.sheets, 'Sheet 21 of 21');
});

test('a failed run shows the server message', () => {
  const view = describeImportProgress(
    snapshot({ status: 'failed', phase: 'failed', message: 'The workbook could not be read.' }),
    'check',
    'a.xlsx',
  );
  assert.equal(view.tone, 'failed');
  assert.equal(view.title, 'Check of a.xlsx stopped');
  assert.equal(view.detail, 'The workbook could not be read.');
});

test('percent is clamped and rounded', () => {
  assert.equal(describeImportProgress(snapshot({ percent: 140 }), 'check', 'a').percent, 100);
  assert.equal(describeImportProgress(snapshot({ percent: 12.6 }), 'check', 'a').percent, 13);
  assert.equal(describeImportProgress(snapshot({ percent: Number.NaN }), 'check', 'a').percent, 0);
});
