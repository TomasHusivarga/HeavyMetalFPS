import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const out = await build({
  entryPoints: ['scripts/model-review/probe-stride.mjs'],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: out.outputFiles[0].text })
  const data = readFileSync('outputs/pit-razor-hd/Pit-Razor-web.glb').toString('base64')
  await page.evaluate((bytes) => {
    window.model = bytes
  }, data)
  let positions
  for (const fps of [30, 60, 120]) {
    const rows = await page.evaluate((rate) => window.checkStride(window.model, rate), fps)
    console.log(
      fps,
      rows.map((r) => [r.mode, r.drift, r.heightError, r.steps, r.air]),
    )
    for (const r of rows) {
      assert.ok(r.drift < 0.002 && r.heightError < 0.002)
      if (r.mode === 0) assert.ok(r.standing)
    }
    assert.ok(rows[1].steps >= 6 && rows[1].air === 0)
    assert.ok(rows[2].air > 0 && rows[2].steps > rows[1].steps)
    const path = rows.map((r) => r.position)
    if (positions) assert.deepEqual(path, positions)
    positions = path
  }
} finally {
  await browser.close()
}
