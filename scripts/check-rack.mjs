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
  const results = await page.evaluate(async root => {
    const { devices } = await import(root + 'rack.ts')
    const { buildRack, buildDevice } = await import(root + 'buildRack.ts')
    const { findModel } = await import(root + 'catalog.ts')
    const { exportGroup } = await import(root + 'exportCabinet.ts')
    const { inspectFile } = await import('/scripts/cabinet-preview.mjs')
    let unit = 1
    const layout = devices.map(d => {
      const start = unit
      unit += d.units
      return { id: d.id, unit: start }
    })
    const results = []
    for (const d of devices) {
      const file = await exportGroup(buildDevice(d, true))
      results.push({ id: d.id, ...await inspectFile(file, true, true) })
    }
    const rack = findModel('compute')
    const full = Array.from({length: 42}, (_, i) => ({ id: 'switch', unit: i+1 }))
    for (const mounts of [layout, full, []]) {
      const file = await exportGroup(buildRack(rack, mounts, true))
      results.push({ count: mounts.length, ...await inspectFile(file, false) })
    }
    return results
  }, root)
  assert.equal(results.length, 13)
  for (const r of results) {
    console.log(r.name, r.bytes, r.meshes)
    assert.ok([...r.min, ...r.max].every(Number.isFinite))
    if (r.id) {
      assert.equal(r.size[0], 2048)
      assert.equal(r.meshes, 2)
      if (process.argv.includes('--thumbs')) {
        mkdirSync('.' + root + 'equipment', { recursive: true })
        writeFileSync('.' + root + 'equipment/' + r.id + '.webp', Buffer.from(r.image.split(',')[1], 'base64'))
      }
    } else {
      assert.equal(r.extras.rackLayout.frame, 'compute')
      assert.equal(r.extras.rackLayout.mounts.length, r.count)
      assert.ok(r.nodes.includes('Rack_door'))
      assert.equal(r.nodes.filter(n => n.startsWith('Tray_U')).length, r.count)
    }
  }
} finally {
  await browser.close()
}
