import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { printWidth } from './printSurface.ts'

test('standalone artwork has four times as many pixels as a mounted device', () => {
  assert.equal(printWidth.standalone, 4096)
  assert.equal(printWidth.standalone, 2 * printWidth.mounted)
  assert.equal(printWidth.room, 512)
})

// Run the real browser encoder and GLTFLoader without requiring a running app
// or a GPU. Developers can opt in locally by setting CHROMIUM_PATH.
const chrome = process.env.CHROMIUM_PATH || (process.env.CI &&
  ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => existsSync(path)))

test('4K cabinet and device exports round-trip within the library size limit', {
  skip: chrome ? false : 'Set CHROMIUM_PATH to run the browser export checks',
  timeout: 240_000,
}, async () => {
  const { createServer } = await import('vite')
  const server = await createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 0, hmr: false },
    optimizeDeps: { noDiscovery: true },
    logLevel: 'error',
  })
  try {
    await server.listen()
    const address = server.httpServer?.address()
    assert.ok(address && typeof address === 'object')
    const env = { ...process.env, CHROMIUM_PATH: chrome, DCIM_URL: 'http://127.0.0.1:' + address.port }
    for (const script of ['check-cabinet-exports', 'check-rack']) {
      const { stdout } = await promisify(execFile)(process.execPath, ['scripts/' + script + '.mjs'], { env })
      const sizes = [...stdout.matchAll(/\.glb (\d+)/g)].map(m => Number(m[1]))
      assert.ok(sizes.length >= (script === 'check-rack' ? 45 : 32))
      console.log(script, sizes.length, 'exports verified, largest file in bytes', Math.max(...sizes))
    }
  } finally {
    await server.close()
  }
})
