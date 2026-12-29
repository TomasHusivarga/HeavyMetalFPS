import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { backgroundPage, openGame } from './background-page.mjs'

const root = 'outputs/qa/encore/options'
mkdirSync(root, { recursive: true })
const url = pathToFileURL('outputs/browser-demo/House-Lights.html').href
const { browser, page } = await backgroundPage({
  viewport: { width: 1280, height: 720 },
  reducedMotion: 'reduce',
})
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (e) => {
  if (e.type() === 'error' || /GL_INVALID/.test(e.text())) errors.push(e.text().slice(-160))
})
const el = (id) => page.locator('#' + id)
const snap = async (name) => page.screenshot({ path: root + '/' + name + '.jpg', quality: 94 })
const click = async (id) => el(id).click()
const ready = () => page.locator('#play:enabled').waitFor({ timeout: 120000 })
const size = () =>
  page.evaluate(() => {
    const c = document.querySelector('canvas')
    return [c.width, c.height]
  })
const adjust = async (id, value) =>
  el(id).evaluate((e, v) => {
    e.value = v
    e.dispatchEvent(new Event('input', { bubbles: true }))
  }, String(value))
async function stepClock() {
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
}
try {
  await openGame(page, url)
  await ready()
  assert.equal(await el('options').count(), 1, 'Settings are reachable from the game title')
  await click('options')
  assert.ok(await el('reduced').isChecked())
  assert.equal(await el('scale').inputValue(), '100')
  assert.equal(await el('effects').inputValue(), '100')
  await snap('settings')
  await adjust('scale', 75)
  await adjust('sensitivity', 135)
  await adjust('music', 30)
  await adjust('effects', 80)
  await el('simple').check()
  await el('invert').check()
  await click('apply-options')
  await stepClock()
  assert.deepEqual(await size(), [960, 540])
  await click('play')
  await page.mouse.click(565, 392)
  await page.waitForFunction(() => document.querySelector('#count').textContent === '5')
  await page.keyboard.press('Escape')
  const hp = await el('hp').textContent()
  const clock = await el('run-clock').textContent()
  await click('options')
  await el('simple').uncheck()
  await adjust('scale', 100)
  await adjust('fov', 106)
  await click('apply-options')
  await stepClock()
  assert.deepEqual(await size(), [1280, 720])
  assert.equal(await el('hp').textContent(), hp)
  assert.equal(await el('count').textContent(), '5')
  assert.equal(await el('run-clock').textContent(), clock)
  assert.equal(await el('play').textContent(), 'Resume')
  await click('play')
  await page.waitForFunction((t) => document.getElementById('run-clock').textContent !== t, clock)
  await snap('resume')
  await page.keyboard.press('Escape')
  await click('options')
  await adjust('effects', 0)
  await page.keyboard.press('Escape')
  assert.ok(await el('preferences').isHidden())
  assert.ok(await el('veil').isVisible())
  await openGame(page, url)
  await ready()
  await click('options')
  assert.equal(await el('sensitivity').inputValue(), '135')
  assert.equal(await el('effects').inputValue(), '80')
  assert.equal(await el('music').inputValue(), '30')
  assert.ok(await el('invert').isChecked())
  await click('reset-options')
  assert.equal(await el('sensitivity').inputValue(), '100')
  assert.ok(!(await el('invert').isChecked()))
  assert.ok(await el('reduced').isChecked())
  await click('apply-options')
  assert.deepEqual(errors, [])
  console.log(
    'Graphics, field of view, volume and look preferences survived pause, cancel and reload.',
  )
} finally {
  await browser.close()
}
