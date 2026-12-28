import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { backgroundPage, openGame } from './background-page.mjs'

const out = resolve('outputs/browser-demo')
const url = process.argv[2] ?? pathToFileURL(resolve(out, 'Dakka-Showcase.html')).href
const { browser, page } = await backgroundPage({ viewport: { width: 1600, height: 900 } })
try {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 350))
  })
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== new URL(url).origin)
      errors.push(req.url())
  })
  await page.clock.install()
  await openGame(page, url)
  await page.waitForFunction(
    () =>
      document.querySelector('output').hidden ||
      document.querySelector('output').textContent.includes('failed'),
    null,
    { timeout: 60000 },
  )
  assert.ok(await page.locator('output').isHidden(), await page.locator('output').textContent())
  const shot = async (name) => {
    await page.waitForTimeout(300)
    await page.screenshot({ path: resolve(out, `${name}.jpg`), quality: 95 })
  }
  const play = page.getByRole('link', { name: /Play House Lights/ })
  assert.ok(await play.isVisible())
  assert.equal(await play.getAttribute('href'), 'House-Lights.html')
  await shot('Dakka')
  await page.locator('canvas').click()
  await page.waitForFunction(
    () => document.pointerLockElement === document.querySelector('canvas'),
    null,
    { timeout: 4000 },
  )
  await page.waitForTimeout(500)
  const capture = async () => (await page.screenshot()).toString('base64')
  const changed = async (old) => {
    const current = await capture()
    const ratio = await page.evaluate(
      async (frames) => {
        const ctx = new OffscreenCanvas(160, 90).getContext('2d', { willReadFrequently: true })
        const pixels = []
        for (const data of frames) {
          const img = new Image()
          img.src = `data:image/png;base64,${data}`
          await img.decode()
          ctx.drawImage(img, 0, 0, 160, 90)
          pixels.push(ctx.getImageData(0, 0, 160, 90).data)
        }
        return (
          pixels[0].filter((value, i) => Math.abs(value - pixels[1][i]) > 16).length /
          pixels[0].length
        )
      },
      [old, current],
    )
    console.log('changed', ratio)
    assert.ok(ratio > 0.04)
    return current
  }
  const standing = await capture()
  await page.keyboard.down('c')
  await shot('Dakka-Crouch')
  await changed(standing)
  await page.keyboard.up('c')
  await page.waitForTimeout(400)
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 1000))
  await page.keyboard.press('Space')
  await page.clock.runFor(270)
  await page.screenshot({ path: resolve(out, 'Dakka-Jump.jpg'), quality: 95 })
  await changed(standing)
  await page.clock.resume()
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.waitForTimeout(670)
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await shot('Dakka-Play')
  await page.evaluate(() => document.exitPointerLock())
  await page.waitForFunction(() => !document.pointerLockElement)
  await page.keyboard.press('1')
  assert.equal(
    await page
      .locator('h1')
      .innerText()
      .then((s) => s.toLowerCase()),
    'pit razor',
  )
  await shot('Dakka-Pit')
  await page.keyboard.press('2')
  await page.keyboard.press('g')
  await shot('Dakka-Boss')
  await page.keyboard.press('h')
  assert.ok(await page.locator('aside').isHidden())
  const before = await capture()
  await page.keyboard.down('w')
  await page.waitForTimeout(550)
  await page.keyboard.up('w')
  const moved = await changed(before)
  await page.mouse.move(800, 450)
  await page.mouse.down()
  await page.mouse.move(620, 340, { steps: 5 })
  await page.mouse.up()
  await page.waitForTimeout(150)
  await page.evaluate(() => document.exitPointerLock())
  await shot('Dakka-Walk')
  await changed(moved)
  await page.keyboard.press('3')
  await page.keyboard.press('h')
  console.log(
    await page.evaluate(async () => {
      const gaps = []
      let last = 0
      for (let i = 0; i < 150; i++) {
        const now = await new Promise((r) => requestAnimationFrame(r))
        if (i >= 30) gaps.push(now - last)
        last = now
      }
      gaps.sort((a, b) => a - b)
      return { median: gaps[60], p95: gaps[114] }
    }),
  )
  await page.getByRole('button', { name: /Walk/ }).click()
  await page.waitForTimeout(600)
  await shot('Razor-Walk')
  await page.keyboard.press('6')
  await page.keyboard.press('v')
  await page.waitForTimeout(800)
  await shot('Razor-Run')
  assert.equal(await page.getByRole('button', { name: /Run/ }).getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('4')
  await page.waitForTimeout(1200)
  await shot('Razor-Idle')
  await page.keyboard.press('2')
  await page.keyboard.down('w')
  await page.waitForTimeout(1340)
  await page.keyboard.up('w')
  await page.keyboard.down('ArrowUp')
  await page.waitForTimeout(260)
  await page.keyboard.up('ArrowUp')
  await page.keyboard.press('h')
  await shot('Boss-HD')
  await page.keyboard.press('h')
  await page.getByRole('button', { name: /Black Mass/ }).click()
  await page.keyboard.press('5')
  await page.waitForTimeout(1400)
  await shot('Mass-Walk')
  await page.keyboard.press('v')
  await page.getByRole('button', { name: /Run/ }).click()
  await page.waitForTimeout(1800)
  await shot('Mass-Run')
  await page.keyboard.press('4')
  await page.waitForTimeout(2500)
  await shot('Mass-Idle')
  assert.equal(
    await page.getByRole('button', { name: /Idle/ }).getAttribute('aria-pressed'),
    'true',
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
