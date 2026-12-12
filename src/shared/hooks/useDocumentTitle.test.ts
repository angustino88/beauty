import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_TITLE, formatDocumentTitle } from './useDocumentTitle.ts';

test('formatDocumentTitle formats page titles with the LabMango suffix and handles blank values', () => {
  assert.equal(formatDocumentTitle(undefined), APP_TITLE);
  assert.equal(formatDocumentTitle(null), APP_TITLE);
  assert.equal(formatDocumentTitle('   '), APP_TITLE);
  assert.equal(formatDocumentTitle('Dashboard'), 'Dashboard · LabMango');
  assert.equal(formatDocumentTitle('  TKT-42  '), 'TKT-42 · LabMango');
});
