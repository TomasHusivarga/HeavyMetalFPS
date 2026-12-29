import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { backgroundPage, openGame } from './background-page.mjs'

const root = 'outputs/qa/encore/controls'
mkdirSync(root, { recursive: true })
const url = pathToFileURL('outputs/browser-demo/House-Lights.html').href
const { browser, page } = await backgroundPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const el = (id) => page.locator('#' + id)
const read = (id) => el(id).textContent()
const click = (id) => el(id).click()
const snap = (name) => page.screenshot({ path: root + '/' + name + '.jpg', quality: 94 })
const key = (code) => page.keyboard.press(code)
const caps = (id) => read('bind-' + id + ' kbd')
const ready = () => page.locator('#play:enabled').waitFor({ timeout: 120000 })
async function bind(id, code) {
  await click('bind-' + id)
  await key(code)
}
async function editor() {
  await click('options')
  await click('bindings-tab')
  assert.ok(await el('bindings').isVisible())
  assert.ok(await page.locator('.channels').isHidden())
}
async function layout(width, height) {
  await page.setViewportSize({ width, height })
  const issues = await page.evaluate(() => {
    const dialog = document.querySelector('#preferences')
    if (dialog.scrollHeight > dialog.clientHeight + 1) return ['settings footer below frame']
    const color = (id) => getComputedStyle(document.getElementById(id)).color
    if (color('general-tab') === color('bindings-tab')) return ['inactive tab indistinguishable']
    return [dialog, ...dialog.querySelectorAll('button:not([hidden]), .binding-list')]
      .filter((node) => node.clientWidth && node.scrollWidth > node.clientWidth + 1)
      .map((node) => node.id || node.className)
  })
  assert.deepEqual(issues, [], 'controls fit ' + width + '×' + height)
  await snap('bindings-' + width)
}
const tick = () =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )
try {
  await openGame(page, url)
  await ready()
  await editor()
  await bind('jump', 'c')
  assert.equal(await caps('crouch'), 'Space')
  assert.match(await read('binding-note'), /Swapped/)
  await bind('use', 'Escape')
  assert.equal(await caps('use'), 'E')
  await bind('map', 'ArrowRight')
  assert.match(await read('binding-note'), /Unavailable/)
  await el('bind-map').click({ button: 'middle' })
  assert.equal(await caps('map'), 'MMB')
  await bind('rush', 'Numpad7')
  await bind('fire', 'g')
  await bind('jaw', '2')
  await bind('mute', 'j')
  for (const [w, h] of [
    [1920, 1080],
    [800, 450],
    [390, 844],
    [1280, 720],
  ])
    await layout(w, h)
  await click('apply-options')
  assert.equal(await read('charge b'), 'Num 7')
  assert.match(await read('veil > footer'), /G \/ RMB/)
  assert.equal(await read('run-place kbd'), 'MMB')
  assert.equal(await read('run-escape kbd'), 'Num 7')
  await openGame(page, url)
  await ready()
  await editor()
  assert.equal(await caps('map'), 'MMB')
  await click('reset-options')
  assert.equal(await caps('map'), 'Tab')
  await click('cancel-options')
  assert.equal(await read('run-place kbd'), 'MMB')
  await click('play')
  await tick()
  const clear = await page.evaluate(
    () =>
      document.querySelector('#charge').getBoundingClientRect().right <=
      document.querySelector('#drive').getBoundingClientRect().left,
  )
  assert.ok(clear, 'Long rush binding fits beside the charge meter')
  await snap('play')
  await page.mouse.click(631, 381)
  await tick()
  assert.equal(await read('count'), '6')
  await key('g')
  await page.waitForFunction(() => document.querySelector('#count').textContent === '5')
  await key('j')
  await tick()
  assert.match(await read('note'), /Audio (off|on)/)
  await key('Tab')
  assert.ok(await el('hud').isVisible())
  await page.mouse.click(602, 370, { button: 'middle' })
  assert.ok(await el('chart').isVisible())
  assert.match(await read('close-chart'), /MMB/)
  await click('chart-gear')
  await snap('chart')
  await page.mouse.click(615, 312, { button: 'middle' })
  await tick()
  assert.ok(await el('hud').isVisible())
  assert.equal(await read('count'), '5')
  await key('1')
  await page.waitForFunction(() => document.querySelector('#current').textContent === 'Shotgun')
  await key('2')
  await page.waitForFunction(() => document.querySelector('#current').textContent === 'Jawbreaker')
  await key('Escape')
  await editor()
  await click('reset-options')
  await click('apply-options')
  assert.equal(await read('charge b'), 'Q')
  assert.equal(await read('run-place kbd'), 'Tab')
  await click('play')
  await key('Tab')
  assert.ok(await el('chart').isVisible())
  await key('Escape')
  assert.ok(await el('hud').isVisible())
  assert.deepEqual(errors, [])
  console.log(
    'Rebinding, conflicts, resize, cancel, storage, fire, swap, mute, mouse map and restore passed.',
  )
} finally {
  await browser.close()
}
