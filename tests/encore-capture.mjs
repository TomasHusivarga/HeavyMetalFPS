import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { backgroundPage, openGame } from './background-page.mjs'

const root = 'outputs/qa/encore/capture'
mkdirSync(root, { recursive: true })
const { browser, page } = await backgroundPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const el = (id) => page.locator('#' + id)
const read = (id) => el(id).textContent()
const click = (id) => el(id).click()
const live = () =>
  page.evaluate(() => document.pointerLockElement === document.querySelector('canvas'))
const tick = () =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
async function refuse(mode) {
  await page.evaluate((mode) => {
    const canvas = document.querySelector('canvas')
    if (!mode) {
      delete canvas.requestPointerLock
      return
    }
    const fail = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))
    const error = () => {
      document.dispatchEvent(new Event('pointerlockerror'))
    }
    Object.defineProperty(canvas, 'requestPointerLock', {
      configurable: true,
      value: mode === 'missing' ? undefined : mode === 'event' ? error : fail,
    })
  }, mode)
}

async function paused(ammo) {
  await tick()
  assert.equal(await live(), false)
  assert.ok(await el('veil').isVisible(), 'Keep the run paused if the browser denies mouse capture')
  assert.equal(await read('count'), ammo)
  assert.ok(await el('drag-look').isVisible())
  assert.match(await read('story'), /drag/i)
}

try {
  await openGame(page, pathToFileURL('outputs/browser-demo/House-Lights.html').href)
  await page.locator('#play:enabled').waitFor({ timeout: 120000 })
  await refuse('promise')
  await click('play')
  await paused('6')
  const clock = await read('run-clock')
  await page.keyboard.press('Space')
  await page.mouse.click(1080, 430)
  await page.waitForTimeout(1150)
  assert.equal(await read('run-clock'), clock)
  assert.equal(await read('hp'), '100')
  await page.screenshot({ path: root + '/denied.jpg', quality: 94 })
  await refuse(null)
  await click('play')
  assert.equal(await live(), true)
  await tick()
  assert.equal(await read('count'), '6', 'Retry click must never fire a round')
  await page.mouse.click(640, 350)
  await page.waitForFunction(() => document.getElementById('count').textContent === '5')
  await page.keyboard.press('Tab')
  await refuse('event')
  await click('close-chart')
  await paused('5')
  await refuse('missing')
  await click('play')
  await paused('5')
  await click('drag-look')
  assert.equal(await live(), false)
  assert.ok(await el('hud').isVisible())
  await page.mouse.move(640, 355)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(830, 365, { steps: 10 })
  await page.mouse.up({ button: 'right' })
  await page.keyboard.press('Tab')
  await click('close-chart')
  await tick()
  assert.ok(await el('hud').isVisible())
  assert.equal(await read('count'), '5')
  await page.keyboard.press('Escape')
  await refuse(null)
  await click('play')
  assert.equal(await live(), true)
  await page.keyboard.press('Escape')
  assert.ok(await el('drag-look').isHidden())
  assert.deepEqual(errors, [])
  console.log(
    'Capture rejection, event error, missing API, retry, drag look, map and resume passed.',
  )
} finally {
  await browser.close()
}
