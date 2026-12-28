import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import validator from 'gltf-validator'
import { chromium } from 'playwright-core'

async function verifyMotion(page) {
  await page.locator('#gust').click()
  assert.equal(await page.locator('#simulate').getAttribute('aria-pressed'), 'true')
  await page.locator('#simulate').click()
  const results = await page.evaluate(() => {
    const s = window.review.simulation
    const paused = JSON.stringify(s.metrics())
    return new Promise((resolve) =>
      requestAnimationFrame(() => {
        const frozen = paused === JSON.stringify(s.metrics())
        s.reset()
        s.gust()
        const frames = []
        for (let i = 0; i < 180; i++) {
          s.step(1 / 60)
          frames.push(s.metrics())
        }
        s.reset()
        resolve({ frozen, frames, reset: s.metrics() })
      }),
    )
  })
  assert.ok(results.frozen)
  const peaks = Object.fromEntries(
    Object.keys(results.reset).map((k) => [k, Math.max(...results.frames.map((f) => f[k]))]),
  )
  console.log({ peaks, settled: results.frames.at(-1) })
  assert.equal(peaks.pins, 0)
  assert.ok(peaks.chain > 0.05 && peaks.fabric > peaks.chain)
  assert.ok(peaks.stretch < 0.055)
  assert.ok(results.frames.at(-1).chain < peaks.chain * 0.7)
  assert.equal(results.reset.chain + results.reset.fabric, 0)
}
async function record(page) {
  for (let i = 0; i < 180; i++) {
    const frame = await page.evaluate((i) => {
      const { simulation, view } = window.review
      if (i === 21 || i === 109) simulation.gust()
      simulation.step(1 / 30)
      view(112, 0.12)
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.965).split(',')[1]
    }, i)
    writeFileSync(
      resolve(work, `wind-${String(i).padStart(3, '0')}.jpg`),
      Buffer.from(frame, 'base64'),
    )
  }
}

const boss = process.argv.includes('--boss')
const stem = boss ? 'Black-Mass' : 'Pit-Razor'
const out = resolve('outputs', `${stem.toLowerCase()}-runtime`)
const work = resolve('outputs/disposable', boss ? 'black-mass-bake-v1' : 'razor-bake-v1')
const names = [
  'front',
  'front-left',
  'left',
  'rear-left',
  'back',
  'rear-right',
  'right',
  'front-right',
]
const js = await build({
  entryPoints: ['scripts/model-review/render.mjs'],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  legalComments: 'inline',
})
const bytes = readFileSync(
  resolve(out, process.argv.includes('--master') ? `${stem}.glb` : `${stem}-web.glb`),
)
const report = await validator.validateBytes(new Uint8Array(bytes))
assert.equal(report.issues.numErrors, 0)
assert.equal(report.issues.numWarnings, 0)
const model = bytes.toString('base64')
const pageFile = resolve(out, `${stem}.html`)
const html = readFileSync('scripts/model-review/view.html', 'utf8')
const template = boss
  ? html
      .replace('Pit Razor', 'The Black Mass Unbound')
      .replace('PIT RAZOR', 'THE BLACK MASS UNBOUND')
      .replace('aspect-ratio:1', 'aspect-ratio:4/3')
      .replace(
        '<label>Zoom',
        '<button id="simulate" aria-pressed="false">Chains &amp; cloth</button><button id="gust">Gust</button><button id="rest">Rest pose</button><label>Zoom',
      )
  : html
const refs = Object.fromEntries(
  names.map((name) => [
    name,
    readFileSync(
      resolve(boss ? resolve(out, 'source') : 'outputs/pit-razor-forged', `${name}.png`),
    ).toString('base64'),
  ]),
)
writeFileSync(
  pageFile,
  template
    .replace(
      '/*DATA*/',
      () => `window.boss=${boss};window.model="${model}";window.refs=${JSON.stringify(refs)};`,
    )
    .replace('/*RENDER*/', () => js.outputFiles[0].text.replaceAll('</script', '<\\/script')),
)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 910 } })
  const failures = []
  page.on('pageerror', (err) => failures.push(err.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) failures.push(req.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 240))
  })
  await page.goto(pathToFileURL(pageFile).href)
  await page.waitForFunction(() => window.review?.stats, null, { timeout: 60000 })
  const stats = await page.evaluate(() => window.review.stats)
  console.log(stats)
  assert.equal(stats.bones, boss ? 20 : 17)
  assert.equal(stats.meshes, boss ? 3 : 2)
  assert.ok(stats.triangles < (boss ? 155000 : 80000))
  if (boss) await page.locator('#rest').click()
  for (const [i, name] of names.entries()) {
    await page.locator('nav button').nth(i).click()
    const png = await page.evaluate(
      () => document.querySelector('canvas').toDataURL().split(',')[1],
    )
    writeFileSync(resolve(out, `${name}.png`), Buffer.from(png, 'base64'))
    if (process.argv.includes('--masks')) {
      const mask = readFileSync(resolve(work, `${name}.png`)).toString('base64')
      const overlap = await page.evaluate(
        async ({ mask, angle }) => {
          const ref = new Image()
          ref.src = `data:image/png;base64,${mask}`
          await ref.decode()
          const ctx = new OffscreenCanvas(ref.width, ref.height).getContext('2d', {
            willReadFrequently: true,
          })
          ctx.drawImage(ref, 0, 0)
          const source = ctx.getImageData(0, 0, ref.width, ref.height).data
          const { view, floor, scene } = window.review
          floor.setEnabled(false)
          const bg = scene.clearColor.clone()
          scene.clearColor.set(0, 1, 0, 1)
          view(angle)
          ctx.drawImage(document.querySelector('canvas'), 0, 0)
          const dest = ctx.getImageData(0, 0, ref.width, ref.height).data
          floor.setEnabled(true)
          scene.clearColor = bg
          view(angle)
          let union = 0,
            both = 0
          for (let k = 0; k < source.length; k += 4) {
            const a = source[k + 3] > 127
            const b = dest[k + 1] < 240 || dest[k] > 20
            if (a || b) union++
            if (a && b) both++
          }
          return both / union
        },
        { mask, angle: i * 45 },
      )
      console.log(name, overlap)
      assert.ok(overlap > 0.9)
    }
    if (process.argv.includes('--preview')) break
  }
  await page.locator('#wire').click()
  assert.ok(await page.evaluate(() => window.review.meshes.every((m) => m.material.wireframe)))
  await page.locator('#wire').click()
  await page.locator('#reset').click()
  const box = await page.locator('canvas').boundingBox()
  await page.mouse.move(box.x + 80, box.y + 100)
  await page.mouse.down()
  await page.mouse.move(box.x + 200, box.y + 130)
  await page.mouse.up()
  assert.equal(
    await page
      .locator('output')
      .innerText()
      .then((s) => s.toLowerCase()),
    'free orbit',
  )
  await page.locator('#reset').click()
  await page.locator('input').focus()
  await page.keyboard.press('End')
  assert.equal(
    await page.evaluate(() => document.querySelector('img').style.transform),
    await page.evaluate(() => document.querySelector('canvas').style.transform),
  )
  await page.locator('#reset').click()
  if (boss) {
    await verifyMotion(page)
    if (process.argv.includes('--motion')) await record(page)
  }
  if (process.argv.includes('--benchmark')) {
    console.log(
      await page.evaluate(async () => {
        const samples = []
        let previous = 0
        for (let i = 0; i < 240; i++) {
          const now = await new Promise((resolve) => requestAnimationFrame(resolve))
          if (i >= 60) samples.push(now - previous)
          previous = now
          window.review.simulation?.step(1 / 60)
          window.review.view(i * 2)
        }
        samples.sort((a, b) => a - b)
        return {
          medianMs: samples[90],
          p95Ms: samples[170],
          meanMs: samples.reduce((a, b) => a + b) / samples.length,
        }
      }),
    )
  }
  assert.deepEqual(failures, [])
  console.log(await page.evaluate(() => window.review.engine.getGlInfo().renderer))
} finally {
  await browser.close()
}
