import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { clear, distance, elevation, lift, point } from '../scripts/model-review/house/map.ts'
import { guards, neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { backgroundPage, openGame } from './background-page.mjs'

function plan(side) {
  const g = newGame('jaw'),
    frames = []
  function frame(goal, use = false) {
    const a = g.player
    const target = g.foes
      .filter((f) => f.live && f.hp > 0 && clear(a, f, g.power))
      .sort((l, r) => distance(l, a) - distance(r, a))[0]
    const aim = target ?? goal
    const angle = Math.atan2(aim.x - a.x, a.z - aim.z)
    const dx = Math.round((angle - g.yaw) / 0.00235)
    const pitch = target ? Math.atan2(elevation(target) - elevation(a), distance(a, target)) : 0
    const dy = Math.round((g.pitch - pitch) / 0.00235)
    g.pitch -= dy * 0.00235
    g.yaw += dx * 0.00235
    const dir = Math.atan2(goal.x - a.x, a.z - goal.z) - g.yaw
    const move = distance(goal, a) > 0.25
    const forward = move ? Math.round(Math.cos(dir)) : 0,
      side = move ? Math.round(Math.sin(dir)) : 0
    const fire = !!target && distance(a, target) < 5.4 && g.cool === 0 && !g.reload
    frames.push({ forward, side, fire, dx, dy, use })
    for (let i = 0; i < 6; i++) step(g, { ...neutral, forward, side, fire, use }, 1 / 120, () => {})
  }
  for (const dest of [
    ...(side < 0
      ? [point(0, 9), point(-9.7, 9), point(-9.7, 1), point(0, 1)]
      : [point(0, 14), point(13, 14), point(13, -9.8), point(2, -9.8), point(2, 1)]),
    point(0, -1),
    point(3, -1),
    point(3, -9),
    lift,
  ]) {
    for (let n = 0; n < 160 && distance(g.player, dest) > 0.25; n++) frame(dest)
    if (dest.z === -1 && dest.x === 0) {
      frame(dest, true)
      for (let n = 0; n < 220 && guards(g); n++) frame(dest)
    }
  }
  frame(lift, true)
  assert.ok(g.exit, JSON.stringify([g.player, g.hp, guards(g)]))
  return frames
}
const { browser, page } = await backgroundPage({ viewport: { width: 1280, height: 720 } })
try {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const lite = process.argv.includes('--lite')
  const folder = lite ? 'outputs/qa/house-lite' : 'outputs/qa/house'
  mkdirSync(folder, { recursive: true })
  const snap = async (k) => page.screenshot({ path: `${folder}/${k}.jpg` })
  page.on('console', (m) => {
    if (m.text().includes('Unable to compile effect')) errors.push('shader failed')
  })
  const url =
    process.argv.find((arg) => arg.startsWith('https://')) ??
    pathToFileURL('outputs/browser-demo/House-Lights.html').href
  await openGame(page, url + (lite ? '#lite' : ''))
  await page.waitForFunction(
    () => !document.querySelector('button').disabled,
    {},
    { timeout: 45000 },
  )
  assert.equal(await page.locator('h1').textContent(), 'House Lights')
  const showcase = page.getByRole('link', { name: 'Model showcase' })
  assert.ok(await showcase.isVisible())
  assert.equal(await showcase.getAttribute('href'), 'Dakka-Showcase.html')
  await snap('menu')
  await page.evaluate(() => {
    let now = performance.now(),
      next = []
    performance.now = () => now
    window.requestAnimationFrame = (cb) => next.push(cb)
    window.frame = ({ dx = 0, dy = 0, forward = 0, side = 0, fire = false, use = false } = {}) => {
      const canvas = document.querySelector('canvas')
      const samples = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 96))
      for (let i = 1; i <= samples; i++) {
        const part = (d) => Math.round((d * i) / samples) - Math.round((d * (i - 1)) / samples)
        document.dispatchEvent(
          new MouseEvent('mousemove', { movementX: part(dx), movementY: part(dy) }),
        )
      }
      for (const [code, on] of Object.entries({
        KeyW: forward > 0,
        KeyS: forward < 0,
        KeyA: side < 0,
        KeyD: side > 0,
        KeyE: use,
      }))
        window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }))
      if (fire) {
        canvas.dispatchEvent(new MouseEvent('mousedown'))
        window.dispatchEvent(new MouseEvent('mouseup'))
      }
      now += 50
      const list = next
      next = []
      for (const cb of list) cb(now)
    }
  })
  await page.waitForTimeout(140)
  const start = async (label) => {
    const button = page.getByRole('button', { name: label, exact: true })
    await button.click({ force: true })
    await page.waitForFunction(() => document.pointerLockElement !== null, null, {
      polling: 50,
      timeout: 3000,
    })
  }
  const advance = async (n) =>
    page.evaluate((n) => {
      for (let i = 0; i < n; i++) window.frame()
    }, n)
  await start('Enter the pit')
  await advance(2)
  await page.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: 1337, movementY: 720 }))
    window.frame({ fire: true })
  })
  assert.notEqual(
    await page.locator('#reticle').evaluate((m) => m.style.borderColor),
    'ivory',
    'one mouse spike must not spoil the opening shot',
  )
  assert.equal(await page.locator('#count').textContent(), '5')
  await page.keyboard.press('Escape')
  const restart = page.getByRole('button', { name: 'Restart level', exact: true })
  assert.ok(await restart.isVisible(), 'Pause menu needs Restart level')
  await snap('pause')
  await start('Resume')
  await advance(1)
  assert.equal(await page.locator('#count').textContent(), '5')
  await page.evaluate(() => document.exitPointerLock())
  await start('Restart level')
  await advance(1)
  assert.equal(await page.locator('#hp').textContent(), '100')
  assert.equal(await page.locator('#count').textContent(), '6')
  assert.equal(await page.locator('#reserve').textContent(), '/ 24')
  assert.equal(await page.locator('#job').textContent(), 'Restore power at the breaker')
  assert.ok(await page.locator('#veil').isHidden())
  await page.keyboard.press('Escape')
  for (const side of [-1, 1]) {
    const frames = plan(side)
    await start('Restart level')
    for (let n = 0; n < frames.length; n += 5) {
      await page.evaluate(
        (batch) => {
          for (const f of batch) window.frame(f)
        },
        frames.slice(n, n + 5),
      )

      if (side > 0 && n % 50 === 0) await snap(`gantry${n}`)
      if (n % 35 === 0 && side < 0) await snap(`trip${n}`)
    }
    await advance(14)
    await snap('echo')
    await advance(20)
    await snap('bell')
    await advance(24)
    console.log(
      side,
      frames.length,
      await page.locator('h1').textContent(),
      await page.locator('#job').textContent(),
      errors.slice(0, 2),
    )
    await snap('result')
    assert.equal(await page.locator('h1').textContent(), 'Track clear')
  }
  await start('Restart level')
  await advance(12)
  await snap('game')
  await advance(270)
  assert.equal(await page.locator('h1').textContent(), 'You died')
  await start('Restart level')
  await advance(5)
  assert.equal(await page.locator('#hp').textContent(), '100')
  const ammo = async (n) => assert.equal(await page.locator('#count').textContent(), String(n))
  await ammo(6)
  await page.mouse.down({ button: 'right' })
  await advance(5)
  await snap('aim')
  await page.evaluate(() => window.frame({ fire: true }))
  await ammo(5)
  await snap('kick')
  await page.mouse.up({ button: 'right' })
  await advance(10)
  await page.keyboard.down('r')
  await advance(1)
  await page.keyboard.up('r')
  await advance(17)
  await snap('reload')
  await ammo(5)
  await advance(14)
  await ammo(6)
  await page.evaluate(() => window.frame({ fire: true }))
  await ammo(5)
  await page.keyboard.press('2')
  await advance(16)
  await ammo(2)
  await snap('shotgun')
  await page.keyboard.press('1')
  await advance(7)
  await ammo(5)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('h1').textContent(), 'Paused')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
