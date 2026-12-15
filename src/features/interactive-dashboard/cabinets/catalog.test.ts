import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cabinets, heightOf, resolveModel } from './catalog.ts'

test('cabinet presets are distinct, fit one demo bay and resolve by name', () => {
  assert.ok(cabinets.length >= 12)
  assert.equal(new Set(cabinets.map(m => m.id)).size, cabinets.length)
  assert.equal(new Set(cabinets.map(m => JSON.stringify(m.banks))).size, cabinets.length)
  for (const model of cabinets) {
    assert.ok(heightOf(model) <= 2.81 && model.depth < 1.7)
    assert.equal(resolveModel({ model: null, name: model.name + ' 01' }), model)
  }
})

test('the demo respects a local choice and ignores stale IDs', () => {
  const rack = { name: 'Fiber 2', model: 'GPU-Server' }
  assert.equal(resolveModel(rack, 'cooling').id, 'cooling')
  assert.equal(resolveModel(rack, 'removed').id, 'gpu')
  assert.equal(resolveModel({ model: null, name: 'Station 20' }).id, 'compute')
})
