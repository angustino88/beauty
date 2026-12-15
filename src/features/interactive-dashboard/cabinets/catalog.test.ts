import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { cabinets, heightOf, widthOf, resolveModel } from './catalog.ts'
import { rooms } from './demo/fixtures.ts'

test('all cabinets have unique silhouettes or panel layouts and a matching preview', () => {
  assert.equal(cabinets.length, 32)
  assert.equal(new Set(cabinets.map(m => m.id)).size, cabinets.length)
  assert.equal(new Set(cabinets.map(m => m.name)).size, cabinets.length)
  assert.equal(new Set(cabinets.map(m => JSON.stringify(m.banks))).size, cabinets.length)
  for (const model of cabinets) {
    assert.ok(heightOf(model) <= 2.81 && model.depth < 1.7 && widthOf(model) < 1.4, model.name)
    assert.equal(resolveModel({ model: null, name: model.name + ' 01' }), model)
    assert.ok(existsSync(new URL('./thumbs/' + model.id + '.webp', import.meta.url)), model.id)
  }
})

test('the three demo rooms cover all presets once and keep station preferences separate', () => {
  const stations = rooms.flatMap(room => room.racks)
  assert.deepEqual(stations.map(s => resolveModel(s).id), cabinets.map(m => m.id))
  assert.equal(new Set(stations.map(s => s.id)).size, cabinets.length)
  assert.deepEqual(rooms[0].racks.map(s => s.id), [1,2,3,5,7,8,9,10,11,12,14,15])
  for (const room of rooms) {
    assert.equal(room.slots.length, room.rows * room.cols)
    assert.ok(room.racks.every(s => Number.isFinite(s.temperature)))
  }
})

test('specific presets take precedence over generic rack keywords', () => {
  for (const [name, id] of [
    ['GPU-Server','gpu'], ['NVMe storage','flash'], ['ATS transfer switch','transfer'],
    ['Battery string','battery'], ['Power analyzer','analyzer'], ['Core switch','network'],
    ['Power cabinet','pdu'], ['Battery','ups'],
  ]) assert.equal(resolveModel({ model: null, name }).id, id)
})

test('the demo respects a local choice and ignores stale IDs', () => {
  const rack = { name: 'Fiber 2', model: 'GPU-Server' }
  assert.equal(resolveModel(rack, 'cooling').id, 'cooling')
  assert.equal(resolveModel(rack, 'removed').id, 'gpu')
  assert.equal(resolveModel({ model: null, name: 'Station 20' }).id, 'compute')
})
