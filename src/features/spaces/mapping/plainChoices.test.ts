import assert from 'node:assert/strict';
import test from 'node:test';
import { choiceCode, withPlainMappingChoices, withPlainStorageChoices } from './plainChoices.ts';

test('choiceCode reads a code from a choice object or a plain string', () => {
  assert.equal(choiceCode({ value: 'rear', label: 'Rear' }), 'rear');
  assert.equal(choiceCode('front'), 'front');
  assert.equal(choiceCode(null), null);
  assert.equal(choiceCode(undefined), undefined);
});

test('mapping enums arrive as codes for room slots, station types, rack items and bench racks', () => {
  const data = withPlainMappingChoices({
    room_slots: [{ id: 1, slot_type: { value: 'storage', label: 'Storage' }, status: { value: 'blocked', label: 'Blocked' } }],
    stations: [
      {
        id: 2,
        type: { id: 3, name: 'Rack', kind: { value: 'rack', label: 'Rack' } },
        rack: [
          {
            equipment_id: 4,
            rack_face: { value: 'rear', label: 'Rear' },
            mount_type: { value: 'zero_u', label: '0U' },
            zero_u_side: { value: 'left', label: 'Left' },
          },
          { equipment_id: 5, rack_face: { value: 'front', label: 'Front' }, mount_type: { value: 'rails', label: 'Rails' }, zero_u_side: null },
        ],
      },
      { id: 6, type: null },
    ],
    benches: [{ id: 7, rack: { rack_unit: 4, rack_unit_height: 1, rack_face: { value: 'front', label: 'Front' } } }, { id: 8, rack: null }],
  });
  assert.deepEqual(data.room_slots, [{ id: 1, slot_type: 'storage', status: 'blocked' }]);
  assert.equal(data.stations[0].type?.kind, 'rack');
  assert.deepEqual(data.stations[0].rack, [
    { equipment_id: 4, rack_face: 'rear', mount_type: 'zero_u', zero_u_side: 'left' },
    { equipment_id: 5, rack_face: 'front', mount_type: 'rails', zero_u_side: null },
  ]);
  assert.equal(data.stations[1].type, null);
  assert.equal(data.benches[0].rack?.rack_face, 'front');
  assert.equal(data.benches[1].rack, null);
});

test('an older response with plain strings reads the same', () => {
  const data = { room_slots: [{ id: 1, slot_type: 'station', status: 'usable' }], stations: [], benches: [] };
  assert.deepEqual(withPlainMappingChoices(data), data);
});

test('storage layout kinds and spec source arrive as codes', () => {
  const layout = withPlainStorageChoices({
    station_id: 1,
    spec_source: { value: 'visual_model', label: 'Visual model' },
    compartments: [{ id: 'd1', kind: { value: 'drawer', label: 'Drawer' } }],
    actuators: [{ id: 'a1', kind: { value: 'slide', label: 'Slide' } }],
  });
  assert.equal(layout.spec_source, 'visual_model');
  assert.equal(layout.compartments[0].kind, 'drawer');
  assert.equal(layout.actuators[0].kind, 'slide');
});
