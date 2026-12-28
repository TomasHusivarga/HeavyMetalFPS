import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { backgroundPage, openGame } from './background-page.mjs'

const lite = process.argv.includes('--lite')
const narrow = process.argv.includes('--narrow')
const stance = process.argv.includes('--stance')
const out = `outputs/qa/roadie/${stance ? 'stance' : narrow ? 'narrow' : lite ? 'lite' : 'full'}`
mkdirSync(out, { recursive: true })
const { browser, page } = await backgroundPage({
  viewport: stance
    ? { width: 896, height: 504 }
    : narrow
      ? { width: 960, height: 720 }
      : { width: 1280, height: 720 },
})
try {
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 200))
    }
  })
  const target =
    process.argv.find((s) => s.startsWith('https://')) ??
    pathToFileURL('outputs/browser-demo/House-Lights.html').href
  await openGame(page, target + (lite ? '#lite' : ''))
  await page.waitForFunction(
    () => ['Enter the pit', 'Load failed'].includes(document.querySelector('#play').textContent),
    null,
    { timeout: 60000 },
  )
  assert.equal(
    await page.locator('#play').textContent(),
    'Enter the pit',
    await page.locator('#story').textContent(),
  )
  const snap = async (id) => page.screenshot({ path: `${out}/${id}.jpg`, quality: 94 })
  await snap('menu')
  await page.evaluate(() => {
    let time = performance.now(),
      next = []
    performance.now = () => time
    window.requestAnimationFrame = (cb) => next.push(cb)
    window.tick = (n) => {
      for (let i = 0; i < n; i++) {
        time += 1000 / 60
        const batch = next
        next = []
        for (const cb of batch) cb(time)
      }
    }
    window.look = (dy, dx) => {
      const count = Math.ceil(Math.hypot(dx, dy) / 50)
      for (let i = 0; i < count; i++) {
        const part = (x) => Math.round((x * (i + 1)) / count) - Math.round((x * i) / count)
        document.dispatchEvent(
          new MouseEvent('mousemove', { movementX: part(dx), movementY: part(dy) }),
        )
      }
    }
  })
  await page.waitForTimeout(140)
  const run = (n) => page.evaluate((n) => window.tick(n), n)
  const look = (dy, dx = 0) => page.evaluate(([y, x]) => window.look(y, x), [dy, dx])
  const start = async (id = 'restart') => {
    await page.locator(`#${id}`).click({ force: true })
    await page.waitForFunction(() => document.pointerLockElement !== null, null, { polling: 50 })
    await run(2)
  }
  const fire = async () => {
    await page.mouse.down()
    await page.mouse.up()
  }
  await start('play')
  await snap('ready')
  if (stance) {
    await look(700)
    await run(1)
    await snap('boots')
    await look(0, 82)
    await run(1)
    await snap('twist')
    await look(0, 262)
    await run(6)
    await snap('turn')
    await page.keyboard.down('w')
    await run(12)
    await snap('stride')
    await page.keyboard.up('w')
    await page.keyboard.down('c')
    await run(15)
    await snap('low')
    await page.keyboard.up('c')
    await page.keyboard.press('2')
    await run(17)
    await snap('shotgun')
    assert.deepEqual(errors, [])
  } else {
    await fire()
    await run(4)
    await snap('fire')
    assert.equal(
      await page.locator('#count').textContent(),
      '5',
      'the canvas must accept a real browser click',
    )
    await run(28)
    await look(700)
    await run(2)
    await snap('boots')
    await page.keyboard.down('w')
    await run(8)
    await snap('walk')
    await run(12)
    await snap('stride')
    await page.keyboard.up('w')
    await page.keyboard.down('c')
    await run(16)
    await snap('low')
    await page.keyboard.up('c')
    await run(15)
    await page.keyboard.press('Space')
    await run(14)
    await snap('jump')
    await run(23)
    await snap('land')
    await look(-617)
    await run(8)
    await page.keyboard.press('r')
    await run(56)
    await snap('reload')
    assert.equal(
      await page.locator('#cue').textContent(),
      'Reloading',
      'a quick reload tap must survive until the next simulation step',
    )
    await run(38)
    assert.equal(await page.locator('#count').textContent(), '6')
    await page.mouse.down({ button: 'right' })
    await run(14)
    await snap('aim')
    assert.ok(
      (await page.locator('#reticle').boundingBox()).width < 18,
      'aim should tighten the reticle',
    )
    await page.mouse.up({ button: 'right' })
    await page.keyboard.press('2')
    await run(24)
    await snap('shotgun')
    await page.keyboard.press('Escape')
    await start()
    await run(74)
    await snap('approach')
    await run(18)
    await snap('draw')
    await page.keyboard.down('d')
    await page.keyboard.press('q')
    await run(6)
    await snap('rush')
    await page.keyboard.up('d')
    await run(15)
    await look(163, -364)
    await run(4)
    await snap('evade')
    assert.equal(await page.locator('#hp').textContent(), '100')
    await run(26)
    await snap('recovery')
    assert.deepEqual(errors, [])
  }
  console.log(out, 'ok')
} finally {
  await browser.close()
}
