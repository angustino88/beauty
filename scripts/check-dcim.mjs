import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 860 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const click = name => page.getByRole('button', { name, exact: true }).click()
  await page.goto(process.env.DCIM_URL || 'http://localhost:3000/dcim.html')
  await click('A01')
  await click('Pin readings')
  await click('Unpin readings')
  await page.getByText('Change model').click()
  assert.ok(await page.locator('.dc-models button').count() >= 12)
  await click('Liquid CDU')
  await click('Rear')
  await click('Front')
  await click('Orbit')
  const download = page.waitForEvent('download', { timeout: 45000 })
  await click('Export GLB')
  const file = await download
  const glb = readFileSync(await file.path())
  assert.equal(glb.subarray(0, 4).toString(), 'glTF')
  // GLB header, JSON chunk, then binary chunk containing the embedded PNG.
  const length = glb.readUInt32LE(12)
  const json = JSON.parse(glb.subarray(20, 20 + length))
  const view = json.bufferViews[json.images[0].bufferView]
  const image = 28 + length + (view.byteOffset ?? 0)
  assert.equal(glb.readUInt32BE(image + 16), 2048)
  assert.equal(glb.readUInt32BE(image + 20), 4096)
  await click('Apply to A01')
  await page.reload()
  await click('A01')
  await page.getByText('Liquid CDU', { exact: true }).waitFor()
  await click('Restore automatic model')
  await page.getByText('Compute rack', { exact: true }).waitFor()
  await click('All stations')
  await page.getByLabel('Find station').fill('gpu')
  assert.equal(await page.locator('.dc-row').count(), 1)
  await page.getByTitle('Slot labels').click()
  await page.getByTitle('Slot labels').click()
  await click('A02')
  await click('Model library')
  await click('Room view')
  await click('Top')
  assert.deepEqual(errors, [])
  console.log('DCIM browser checks passed')
} finally {
  await browser.close()
}
