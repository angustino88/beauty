import test from 'node:test';
import assert from 'node:assert/strict';
import { findRoomIndex, roomPath } from './roomPath.ts';

const rooms = [
  { id: 101, name: 'Server room' },
  { id: 7, name: '101' },
  { id: 8, name: 'Data Hall 01' },
  { id: 9, name: 'Data Hall 01' },
  { id: 10, name: '機房' },
  { id: 12, name: '8 Bay' },
];
const segment = (index: number) => roomPath(rooms[index]).split('/').pop()!;

test('every room opens from its own link, same-named and unsluggable rooms included', () => {
  rooms.forEach((_, index) => assert.equal(findRoomIndex(rooms, segment(index)), index));
  assert.equal(roomPath(rooms[3]), '/dashboard/3d/9-data-hall-01');
  assert.equal(roomPath(rooms[4]), '/dashboard/3d/10-room');
});

test('links from before ids still open the room by name', () => {
  assert.equal(findRoomIndex(rooms, 'data-hall-01'), 2);
  assert.equal(findRoomIndex(rooms, '101'), 1, 'a room called 101, not the room with id 101');
  assert.equal(findRoomIndex(rooms, '8-bay'), 5, 'a name that starts with a number, not the room with id 8');
});

test('a link made before a rename still opens the room, and an unknown one opens none', () => {
  assert.equal(findRoomIndex(rooms, '8-old-name'), 2);
  assert.equal(findRoomIndex(rooms, '9'), 3);
  assert.equal(findRoomIndex(rooms, 'nowhere'), -1);
  assert.equal(findRoomIndex(rooms, '999-gone'), -1);
});
