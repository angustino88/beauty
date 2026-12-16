import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { cabinets, findModel, unitCount } from './catalog.ts'
import { classifyModelGroup } from '../../spaces/visual-models/modelGroup.ts'
import { isComputer, labDevices, labFamilies, matchesDevice } from './embedded.ts'
import { rackDevices, atUnit, canMount, devices, readRackDraft, starterLayout, supportsRack, validLayout } from './rack.ts'

const compute = findModel('compute')!
test('ten distinct devices have thumbnails and fit together in a compute rack', () => {
  assert.equal(new Set(rackDevices.map(d => d.id)).size, 10)
  let unit = 1
  const mounts = rackDevices.map(d => {
    assert.ok(existsSync(new URL('./equipment/' + d.id + '.webp', import.meta.url)))
    const start = unit
    unit += d.units
    return { id: d.id, unit: start }
  })
  assert.ok(validLayout(compute,mounts))
  assert.deepEqual(readRackDraft({rackLayout:{frame:'compute', mounts}}), { rack:compute, layout:mounts })
})

test('all compatible starter racks have valid equipment and room to add more', () => {
  const racks = cabinets.filter(supportsRack)
  assert.equal(racks.length,10)
  for (const rack of racks) {
    const layout = starterLayout(rack)
    assert.ok(layout.length && validLayout(rack,layout), rack.name)
    assert.ok(Array.from({length:unitCount(rack)}, (_,i) => i+1).some(u => !atUnit(layout,u)))
  }
})

test('rack units are one based and multi-unit devices reserve their full span', () => {
  const layout = [{ unit: 3, id:'gpu' }]
  assert.equal(atUnit(layout,6), layout[0])
  assert.equal(atUnit(layout,7), undefined)
  for (const unit of [-2,0,1.5,2,3,5,6,42,43]) assert.ok(!canMount(compute,layout,{unit,id:'server'}))
  for (const unit of [1,7,41]) assert.ok(canMount(compute,layout,{unit,id:'server'}))
  assert.ok(canMount(compute,layout,{unit:42,id:'switch'}))
  assert.ok(!canMount(findModel('edge')!,[],{unit:1,id:'gpu'}))
  assert.ok(!canMount(findModel('liquid')!,[],{unit:1,id:'switch'}))
})

test('malformed, unsupported and overlapping rack metadata is ignored', () => {
  for (const mounts of [null, {}, [null], [{unit:1,id:'missing'}], [{unit:41,id:'gpu'}],
    [{unit:4,id:'server'},{unit:3,id:'disk'}]]) {
    assert.equal(readRackDraft({rackLayout:{frame:'compute',mounts}}), undefined)
  }
  assert.equal(readRackDraft({rackLayout:{frame:'unknown',mounts:[]}}), undefined)
  assert.ok(validLayout(compute,[]))
})

test('30 lab devices and computers have unique IDs, previews, library classification and tray clearance', () => {
  assert.equal(labDevices.length,30)
  assert.equal(new Set(devices.map(d => d.id)).size,40)
  assert.equal(new Set(devices.map(d => d.name)).size,40)
  for (const family of labFamilies) assert.equal(labDevices.filter(d=>d.family===family).length,5)
  for (const d of labDevices) {
    assert.ok(existsSync(new URL('./equipment/' + d.id + '.webp', import.meta.url)),d.id)
    assert.equal(classifyModelGroup('Reference · '+d.name),isComputer(d) ? 'it' : 'embedded',d.id)
    assert.ok(d.width < .8)
    for (const rack of cabinets.filter(supportsRack)) {
      assert.ok(canMount(rack,[],{ id:d.id, unit:1 }),d.id)
      assert.ok(!canMount(rack,[],{ id:d.id, unit:unitCount(rack)-d.units+2 }))
    }
  }
})

test('computers are searchable by brand, family or model in either picker', () => {
  const ids = (q:string) => labDevices.filter(d => matchesDevice(d,q)).map(d => d.id)
  assert.equal(ids('embedded').length,20)
  assert.equal(ids('computer').length,10)
  assert.deepEqual(ids('Apple laptop'),['macbook-air','macbook-pro'])
  assert.deepEqual(ids('Mac mini'),['mac-mini'])
  assert.deepEqual(ids('hp ZBook'),['zbook'])
})
