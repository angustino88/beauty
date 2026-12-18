import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { stackOnPhone } from './stackOnPhone.ts';

type Row = { id: number };

test('labels each cell with its column title', () => {
  const columns = stackOnPhone<Row>([
    { key: 'a', title: 'Request date' },
    { key: 'b', title: createElement('span', null, 'Required ', createElement('b', null, 'date')) },
    { key: 'c', title: 'Actions', mobileLabel: '' } as never,
  ]);
  const labels = columns.map((col) => (col as { onCell: (r: Row) => Record<string, unknown> }).onCell({ id: 1 })['data-label']);
  assert.deepEqual(labels, ['Request date', 'Required date', '']);
});

test('keeps the attributes a column already sets on its cells', () => {
  const [col] = stackOnPhone<Row>([{ key: 'a', title: 'Name', onCell: () => ({ className: 'x' }) }]);
  const props = (col as { onCell: (r: Row) => Record<string, unknown> }).onCell({ id: 1 });
  assert.equal(props.className, 'x');
  assert.equal(props['data-label'], 'Name');
});
