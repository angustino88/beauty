import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cabinets, catalog, heightOf, resolveModel } from './catalog.ts'
import { deriveNotifications, toRackData } from '../utils/rackMapper.ts'
import { nearestAvailableSlot, toSlotAnchors } from '../utils/slotGrid.ts'
import { mapStationApiItem } from '../../spaces/station/mapper.ts'

test('all cabinets are distinct, fit one bay and resolve by name', () => {
  assert.ok(cabinets.length >= 10)
  assert.equal(new Set(catalog.map(m => m.id)).size, catalog.length)
  assert.equal(new Set(cabinets.map(m => JSON.stringify(m.banks))).size, cabinets.length)
  for (const model of cabinets) {
    assert.ok(heightOf(model) <= 2.81 && model.depth < 1.7)
    assert.equal(resolveModel({ model: null, name: model.name + ' 01' }), model)
  }
})

test('local choice overrides reported model, then name, with stable fallback', () => {
  const rack = toRackData(mapStationApiItem({
    rack_model: { model_name: 'GPU-Server' }, name: 'Fiber 2',
    rack_manufacturer: { manufacturer_name: 'Vendor' },
  }), null, null)
  assert.equal(rack.manufacturer, 'Vendor')
  assert.equal(resolveModel(rack, 'original').id, 'original')
  assert.equal(resolveModel(rack, 'removed').id, 'gpu')
  assert.equal(resolveModel({ model: null, name: 'Station 20' }).id, 'compute')
})

test('missing readings remain missing while measured alerts and zeros count', () => {
  const rows = [{}, { humidity: 77 }, { temperature: 31 }, { power_usage: 0, temperature: 0, humidity: 0 }]
    .map(row => toRackData(mapStationApiItem(row), null, null))
  assert.equal(rows[0].temperature, null)
  assert.equal(rows[3].powerUsage, 0)
  assert.deepEqual(deriveNotifications(rows), { ok: 1, warning: 1, critical: 1, unknown: 1 })
})

test('blocked, retired, and externally occupied slots cannot be drop targets', () => {
  const slots = toSlotAnchors(['blocked','retired','usable','usable'].map((service_status, id) =>
    ({ id, service_status, occupied: id === 2, row_index: 0, col_index: id, slot_code: String(id), rack: null })), 1, 4)
  assert.equal(nearestAvailableSlot(slots[0].position, slots, 12)?.id, 3)
})
