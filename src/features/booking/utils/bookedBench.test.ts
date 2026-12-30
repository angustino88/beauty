import test from 'node:test';
import assert from 'node:assert/strict';
import { bookedBenchDetail } from './bookedBench.ts';

const computer = (id: number, name: string, sku = `PC-${id}`) => ({ id, sku, name, hostname: '' });
const choice = (computers: ReturnType<typeof computer>[]) => ({ id: 7, sku: 'BEN-7', name: 'Bench 7', computers });
// What the bookings list returns: the bench by name only, no computer.
const booking = { bench: { id: 7, name: 'Bench 7' } } as Parameters<typeof bookedBenchDetail>[0];

test('a booked bench shows its SKU and every computer on it', () => {
  assert.equal(bookedBenchDetail(booking, choice([computer(1, 'LAB-01')])), 'BEN-7 · LAB-01');
  assert.equal(bookedBenchDetail(booking, choice([computer(1, 'LAB-01'), computer(2, '')])), 'BEN-7 · LAB-01, PC-2');
});

test('only a bench known to have no computer says so', () => {
  assert.equal(bookedBenchDetail(booking, choice([])), 'BEN-7 · No computer assigned');
  assert.equal(bookedBenchDetail(booking, undefined), '');
});

test('a computer recorded on the booking itself wins', () => {
  const recorded = { ...booking, computer: { computer_name: 'LAB-OLD' } } as typeof booking;
  assert.equal(bookedBenchDetail(recorded, choice([computer(1, 'LAB-01')])), 'BEN-7 · LAB-OLD');
});
