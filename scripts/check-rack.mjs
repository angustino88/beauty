import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const root = '/src/features/interactive-dashboard/cabinets/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const url = new URL('/rack-check.html', process.env.DCIM_URL || 'http://localhost:3000/')
  await page.route(url.href, route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }))
  await page.goto(url.href)
  const thumbs = process.argv.includes('--thumbs')
  const results = await page.evaluate(async ({ root, thumbs }) => {
    const { devices, rackDevices } = await import(root + 'rack.ts')
    const { buildRack, buildDevice } = await import(root + 'buildRack.ts')
    const { buildLabDevice } = await import(root + 'buildLabDevice.ts')
    const { findModel } = await import(root + 'catalog.ts')
    const { exportGroup } = await import(root + 'exportCabinet.ts')
    const { inspectFile } = await import('/scripts/cabinet-preview.mjs')
    let unit = 1
    const layout = rackDevices.map(d => {
      const start = unit
      unit += d.units
      return { id: d.id, unit: start }
    })
    const results = []
    for (const d of devices) {
      const file = await exportGroup(buildDevice(d, true))
      const laptop = d.family==='Laptops'
      const model = await inspectFile(file, thumbs, true, d.family && d)
      const closed = laptop ? await inspectFile(await exportGroup(buildLabDevice(d,true,false,false)), false) : null
      results.push({ id: d.id, units:d.units, lab:!!d.family, laptop, closed, ...model })
    }
    const rack = findModel('compute')
    const full = Array.from({length: 42}, (_, i) => ({ id: 'switch', unit: i+1 }))
    // Pack the lab catalog into as many racks as needed, preserving catalog order.
    const groups = [[]]
    unit = 1
    for (const d of devices.filter(d=>d.family)) {
      if (unit+d.units>43) {
        groups.push([])
        unit = 1
      }
      groups.at(-1).push({ id:d.id, unit })
      unit += d.units
    }
    for (const mounts of [layout, full, [], ...groups]) {
      const file = await exportGroup(buildRack(rack, mounts, true))
      results.push({ count: mounts.length, ...await inspectFile(file, false) })
    }
    return results
  }, { root, thumbs })
  assert.equal(results.filter(r=>r.id).length, 40)
  assert.equal(results.filter(r=>r.lab).length, 30)
  for (const r of results) {
    console.log(r.name, r.bytes, r.meshes)
    assert.ok([...r.min, ...r.max].every(Number.isFinite))
    if (r.id) {
      assert.equal(r.size[0], 4096, r.name)
      if (r.laptop) {
        assert.deepEqual(r.widths, [4096,4096,4096])
        assert.ok(r.nodes.includes('Display') && r.nodes.includes('Keyboard'))
        assert.ok(r.extras.lidOpen && r.max[1] > .3)
        assert.equal(r.closed.extras.lidOpen,false)
        assert.ok(!r.closed.nodes.includes('Display'))
        assert.deepEqual(r.closed.widths,[4096])
        console.log(r.closed.name,r.closed.bytes,'closed')
      } else assert.equal(r.meshes, 2)
      if (r.lab) {
        assert.equal(r.extras.labDevice,r.id)
        const stored = r.closed ?? r
        assert.ok(stored.max[1] <= r.units*.06-.01 && stored.min[1] >= -.00001,r.id)
        assert.ok(r.max[2] < .07 && r.min[2] > -.91,r.id)
        assert.ok(r.max[0] < .4 && r.min[0] > -.4,r.id)
      }
      if (thumbs) {
        mkdirSync('.' + root + 'equipment', { recursive: true })
        writeFileSync('.' + root + 'equipment/' + r.id + '.webp', Buffer.from(r.image.split(',')[1], 'base64'))
      }
    } else {
      assert.deepEqual(r.widths, Array(r.count).fill(2048), 'Mounted texture widths for ' + r.count + ' devices')
      assert.equal(r.extras.rackLayout.frame, 'compute')
      assert.equal(r.extras.rackLayout.mounts.length, r.count)
      assert.ok(r.nodes.includes('Rack_door'))
      assert.ok(!r.nodes.includes('Display') && !r.nodes.includes('Keyboard'))
      assert.equal(r.nodes.filter(n => n.startsWith('Tray_U')).length, r.count)
    }
  }
} finally {
  await browser.close()
}
