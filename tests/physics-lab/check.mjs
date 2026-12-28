import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const base = resolve('tests/physics-lab')
const result = await build({
  entryPoints: [resolve(base, 'proxy.mjs')],
  bundle: true,
  format: 'iife',
  write: false,
})
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  await page.route('**/*', (route) =>
    route.request().url().endsWith('.wasm')
      ? route.fulfill({
          path: resolve(base, 'node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm'),
          contentType: 'application/wasm',
        })
      : route.fulfill({ body: '<html></html>', contentType: 'text/html' }),
  )
  await page.goto('http://physics.test/')
  await page.addScriptTag({ content: result.outputFiles[0].text })
  const data = await page.evaluate(() => window.test())
  console.log(data)
  assert.ok(
    Math.abs(data[0].flight) < 0.005 &&
      data[1].flight > 0.35 &&
      data[2].flight < -0.35 &&
      data[1].x > 1 &&
      data[2].x < -1,
  )
  for (const trial of data)
    assert.ok(trial.y > 0.1 && trial.y < 1.3 && trial.span < 1 && trial.remaining === 1)
} finally {
  await browser.close()
}
