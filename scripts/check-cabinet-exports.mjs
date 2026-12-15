// Run with the Vite dev server. --thumbs updates previews from the actual meshes.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const root = '/src/features/interactive-dashboard/cabinets/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const url = new URL('/cabinet-check.html', process.env.DCIM_URL || 'http://localhost:3000/')
  await page.route(url.href, route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }))
  await page.goto(url.href)
  const ids = await page.evaluate(async root => {
    const { cabinets } = await import(root + 'catalog.ts')
    return cabinets.map(item => item.id)
  }, root)
  assert.equal(new Set(ids).size, 32)
  const thumbs = process.argv.includes('--thumbs')
  const previews = new Map()
  for (const id of ids) {
    const result = await page.evaluate(async ({ id, thumbs }) => {
      const { verifyCabinet } = await import('/scripts/cabinet-preview.mjs')
      return verifyCabinet(id, thumbs)
    }, { id, thumbs })
    if (thumbs) {
      assert.match(result.image, /^data:image\/webp;base64,/)
      previews.set(id, Buffer.from(result.image.split(',')[1], 'base64'))
    }
    assert.deepEqual(result.size, [4096, 4096], id)
    assert.equal(result.meshes, 2)
    const { min, max } = result
    assert.ok([...min, ...max].every(Number.isFinite), id)
    assert.ok(min[1] >= -.001 && max[1] < 2.85, id)
    assert.ok(min[0] > -.7 && max[0] < .7, id)
    assert.ok(min[2] > -1 && max[2] < 1.14, id)
    console.log(result.name, result.bytes, 'bytes')
  }
  for (const [id, data] of previews) writeFileSync('.' + root + 'thumbs/' + id + '.webp', data)
  console.log(ids.length, thumbs ? 'thumbnails rendered' : 'cabinet exports verified')
} finally {
  await browser.close()
}
