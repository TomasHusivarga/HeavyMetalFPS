import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const out = await build({
  entryPoints: [resolve('scripts/model-review/probe-legs.mjs')],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
})
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: out.outputFiles[0].text })
  for (const stem of ['Pit-Razor', 'Black-Mass']) {
    const data = readFileSync(`outputs/${stem.toLowerCase()}-runtime/${stem}-web.glb`).toString(
      'base64',
    )
    const result = await page.evaluate(
      ([data, boss]) => window.checkLegs(data, boss),
      [data, stem === 'Black-Mass'],
    )
    console.log(stem, result)
    assert.equal(result.report.length, stem === 'Black-Mass' ? 4 : 2)
    for (const entry of result.report) assert.ok(entry.distance < 0.001, entry.foot)
  }
} finally {
  await browser.close()
}
