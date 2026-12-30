import test from 'node:test';
import assert from 'node:assert/strict';
import { planBuilding, type RoomBox } from './floorLayout.ts';
import { makeFloor, makeRoom } from './testSites.ts';

const overlap = (a: RoomBox, b: RoomBox) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.depth && b.y < a.y + a.depth;

test('rooms keep their true size, never overlap and stay on the shared slab', () => {
  const sizes: ([number, number] | null)[] = [[18, 12], [6, 9], [30, 4], null, [3, 3], [12, 12], [5, 8]];
  const big = { ...makeFloor(2, 'ok', []), rooms: sizes.map((size, i) => makeRoom(i + 1, size)) };
  const plan = planBuilding([big, makeFloor(1, 'ok', [20])]);
  for (const { boxes } of plan.floors) {
    boxes.forEach((box, i) => {
      assert.ok(box.x + box.width < plan.width && box.y + box.depth < plan.depth);
      boxes.slice(i + 1).forEach((other) => assert.ok(!overlap(box, other), `${box.room.name} on ${other.room.name}`));
    });
  }
  const measured = plan.floors[0].boxes.find((box) => box.room.id === 1)!;
  assert.deepEqual([measured.width, measured.depth, measured.isAssumed], [18, 12, false]);
  assert.equal(plan.floors[0].boxes.find((box) => box.room.id === 4)!.isAssumed, true);
});

test('a building without rooms still has a slab to draw', () => {
  const plan = planBuilding([]);
  assert.ok(plan.width > 0 && plan.depth > 0);
});
