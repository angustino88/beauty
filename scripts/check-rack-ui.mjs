import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({viewport: {width: 1240, height: 860}})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const button = name => page.getByRole('button',{name, exact:true})
  const click = name => button(name).click()
  await page.goto(process.env.DCIM_URL || 'http://localhost:3000/dcim.html')
  await click('A01')
  await click('Configure rack')
  assert.equal(await page.locator('.rk-list button').count(), 10)
  assert.ok(await button('Pull out tray').isDisabled())
  await click('Open door')
  await click('GPU accelerator 4U')
  await click('U29 free')
  assert.ok(await button('Pull out tray').isDisabled())
  await click('U21 free')
  await click('Pull out tray')
  await click('Install')
  assert.ok(await button('Close door').isDisabled())
  await button('U21 GPU accelerator').waitFor()
  await click('Slide in')
  await click('Close door')
  await click('Save layout')
  await page.reload()
  await click('A01')
  await click('Configure rack')
  await button('U21 GPU accelerator').waitFor()
  await page.setViewportSize({ width:390, height:844 })
  await click('Open door')
  await page.getByLabel('Start unit').selectOption('23')
  await click('Pull out tray')
  await click('Remove')
  await click('Rack server 2U')
  await click('Install')
  await click('Slide in')
  await click('Close door')
  await click('Save layout')
  await page.reload()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dcim:demo:rack-layouts')))
  assert.deepEqual(saved['1/compute'].filter(m => m.unit === 21), [{id:'server',unit:21}])
  assert.deepEqual(errors, [])
  console.log('Desktop and mobile rack checks passed')
} finally {
  await browser.close()
}
