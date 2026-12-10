import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveExportPath, sanitizeSpreadsheetCell } from './export.ts';

test('sanitizeSpreadsheetCell neutralizes spreadsheet formula prefixes while keeping numbers intact', () => {
  assert.equal(sanitizeSpreadsheetCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(sanitizeSpreadsheetCell('+cmd|"/c calc"!A0'), "'+cmd|\"/c calc\"!A0");
  assert.equal(sanitizeSpreadsheetCell('-2+3'), "'-2+3");
  assert.equal(sanitizeSpreadsheetCell('@IMPORTXML()'), "'@IMPORTXML()");
  assert.equal(sanitizeSpreadsheetCell('  =1+1'), "'  =1+1");
  assert.equal(sanitizeSpreadsheetCell('Normal bench name'), 'Normal bench name');
  assert.equal(sanitizeSpreadsheetCell(42), 42);
  assert.equal(sanitizeSpreadsheetCell(null), '');
});

test('resolveExportPath safely traverses nested paths without any casts', () => {
  const row = { booking: { project: { name: 'ADAS' } }, user: { username: 'jdoe' } };
  assert.equal(resolveExportPath(row, ['booking', 'project', 'name']), 'ADAS');
  assert.equal(resolveExportPath(row, 'user'), 'jdoe');
  assert.equal(resolveExportPath(row, ['missing', 'nested']), '');
});
