import test from 'node:test';
import assert from 'node:assert/strict';
import { changedPrices } from './prices.ts';
import type { IRequisitionItem } from './types';

const item = (id: number, unit_price: string): IRequisitionItem => ({ id, description: `Line ${id}`, quantity: 1, unit_price, created_at: '' });

test('only lines whose price changed are sent; a cleared price means it is not known', () => {
  const items = [item(1, '10.00'), item(2, '20.00'), item(3, '30.00'), item(4, '0.00')];
  assert.deepEqual(changedPrices(items, { 1: 77, 2: 20, 3: null, 4: null, 99: 5 }), [
    { item_id: 1, unit_price: '77.00' },
    { item_id: 3, unit_price: '0.00' },
  ]);
  assert.deepEqual(changedPrices(items, {}), []);
});
