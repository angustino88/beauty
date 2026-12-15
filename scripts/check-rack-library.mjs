import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.setDefaultTimeout(45000)
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message) })
  const url = new URL('/dcim.html', process.env.DCIM_URL || 'http://localhost:3000/')
  await page.route(url.href, async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace('/src/features/interactive-dashboard/cabinets/demo/main.tsx','/scripts/rack-library.tsx')
    await route.fulfill({ response, body })
  })
  const assets = []
  let glb
  await page.route('**/rack-test.glb', route => route.fulfill({ body: glb, contentType:'model/gltf-binary' }))
  await page.route('**/api/labs/visual-model-assets**', async route => {
    const request = route.request()
    if (request.method() === 'POST') {
      const form = await new Response(request.postDataBuffer(), { headers: request.headers() }).formData()
      glb = Buffer.from(await form.get('file').arrayBuffer())
      const asset = {
        id:1, name:form.get('name'), url:'/rack-test.glb', size:glb.length, sha256:'test',
        rotation:0, surface:1, usage_count:0, source_url:'', license:'', version:1,
      }
      assets.push(asset)
      await route.fulfill({ status:201, json:{ data:asset } })
    } else {
      await route.fulfill({ json:{ data:assets, meta:{ pagination:{ count:assets.length } } } })
    }
  })
  const click = name => page.getByRole('button', { name, exact:true }).click()
  await page.goto(url.href)
  await page.getByRole('button',{name:/Upload$/}).click()
  await page.getByRole('combobox',{name:'Configure a rack'}).click()
  await page.locator('.ant-select-item-option').filter({hasText:'Compute rack'}).click()
  await click('Open door')
  await click('Pull out tray')
  await click('Install')
  await click('Use rack')
  await click('Add to library')
  await click('Configure a copy')
  await page.getByRole('button',{ name:'U21 Rack server', exact:true }).waitFor()
  assert.equal(assets.length,1)
  assert.deepEqual(errors,[])
  console.log('Rack upload and reconfiguration passed with a mocked library API')
} finally {
  await browser.close()
}
