import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { careerKey } from '../scripts/model-review/survival/career.ts'
import { finishIds } from '../scripts/model-review/survival/finishes.ts'
import { backgroundPage, openGame } from './background-page.mjs'
import { archiveRoot, serveArchive } from './encore-archive.mjs'

const packed = process.argv.includes('--package')
const live = process.argv.find((arg) => arg.startsWith('https://'))
const origin =
  live ?? (packed ? archiveRoot : pathToFileURL('outputs/browser-demo/House-Lights.html').href)
const out = 'outputs/qa/encore/' + (live ? 'live-' : packed ? 'package-' : '') + 'workshop'
mkdirSync(out, { recursive: true })
const { browser, page } = await backgroundPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (e) => {
  if (e.type() === 'error' || /GL_INVALID/.test(e.text())) errors.push(e.text().slice(-180))
})
const el = (id) => page.locator('#' + id)
const fitted = () =>
  page.waitForFunction(
    () => document.querySelector('#turntable').getAttribute('aria-busy') !== 'true',
  )
const click = (id) => el(id).click()
const snap = (name) => page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
const row = (id) => page.locator('[data-item="' + id + '"]')
const career = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), careerKey)
const enter = async () => {
  await openGame(page, origin)
  await page.locator('#play:enabled').waitFor({ timeout: 120000 })
  assert.equal(await el('play').textContent(), 'Start run')
  await page.evaluate(() => document.fonts.ready)
}
const inspect = async () => {
  await click('gun-finishes')
  await page.waitForFunction(
    () => !/Fitting/.test(document.querySelector('#turntable-note').textContent),
  )
  assert.match(await el('turntable-note').textContent(), /Drag/)
}
async function resize(width, height) {
  await page.setViewportSize({ width, height })
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
}
async function size(width, height) {
  await resize(width, height)
  const { available, content } = await el('bench').evaluate((e) => ({
    available: e.clientWidth,
    content: e.scrollWidth,
  }))
  assert.ok(content <= available + 1, 'Dialog overflows at ' + width + '×' + height)
  const clipped = await el('bench').evaluate((panel) =>
    [...panel.querySelectorAll('#inventory button, #item-effect, #fit-item, #turntable canvas')]
      .filter((node) => !node.clientWidth || node.scrollWidth > node.clientWidth + 1)
      .map((node) => node.dataset.item || node.id || node.tagName),
  )
  assert.deepEqual(clipped, [], `Workshop controls overflow at ${width}×${height}`)
}
async function checkRotation(canvas) {
  await canvas.focus()
  await page.keyboard.press('Home')
  const initial = await canvas.screenshot()
  for (const key of ['ArrowUp', 'ArrowDown']) {
    for (let step = 0; step < 12; step++) await page.keyboard.press(key)
    const limit = await canvas.screenshot()
    assert.ok(!limit.equals(initial), `${key} should tilt the preview`)
    await page.keyboard.press(key)
    assert.ok(limit.equals(await canvas.screenshot()), `${key} should stop at the tilt limit`)
    await page.keyboard.press('Home')
    assert.ok(initial.equals(await canvas.screenshot()), 'Home should restore the initial view')
  }
}
async function checkMapKeys(key, width, height, tab) {
  if (width < 640) {
    const panel = el('chart')
    const bottom = await el('close-chart').boundingBox()
    assert.ok(bottom && bottom.y + bottom.height <= height + 1)
    if (tab === 'sides') {
      for (const row of await page.locator('.chart-stage').all()) {
        await row.focus()
        const box = await row.boundingBox()
        assert.ok(
          box && box.y >= 0 && box.y + box.height <= bottom.y + 1,
          key + ' covers the focused stage',
        )
      }
    }
    await page.keyboard.press('End')
    assert.ok(
      await panel.evaluate((n) => n.scrollTop + n.clientHeight >= n.scrollHeight - 1),
      key + ' cannot reach last row',
    )
    await page.keyboard.press('Home')
    assert.ok(await panel.evaluate((n) => n.scrollTop === 0), key + ' cannot return to map')
  }
  if (width === 640) {
    const list = el({ gear: 'chart-loadout', amps: 'chart-circuits', sides: 'chart-stages' }[tab])
    const top = () => list.evaluate((node) => node.scrollTop)
    const end = await list.evaluate((node) => node.scrollHeight - node.clientHeight)
    if (end > 1) {
      await page.keyboard.press('PageDown')
      assert.ok((await top()) > 0, key + ' cannot scroll by keyboard')
      await page.keyboard.press('End')
      assert.ok(Math.abs((await top()) - end) <= 1, key + ' last row unreachable')
      await page.keyboard.press('Home')
      assert.equal(await top(), 0)
    }
  }
}
async function mapLayout() {
  for (const [width, height] of [
    [320, 568],
    [375, 780],
    [840, 500],
    [812, 375],
    [640, 360],
    [1024, 600],
    [1280, 720],
  ]) {
    await resize(width, height)
    for (const tab of ['gear', 'sides', 'amps']) {
      await click('chart-' + tab)
      const key = 'map-' + tab + '-' + width
      await snap(key)
      const clipped = await el('chart').evaluate((panel) => {
        const short = innerWidth < 640
        const nodes = panel.querySelectorAll(
          '.chart-plan svg, .chart-tools button, #chart-pin, #close-chart, #chart-stages:not([hidden]) .chart-stage',
        )
        return [...nodes]
          .filter((node) => {
            const r = node.getBoundingClientRect()
            return (
              !r.width ||
              (!short &&
                !node.classList.contains('chart-stage') &&
                (r.top < -1 || r.bottom > innerHeight + 1)) ||
              r.left < -1 ||
              (node.clientWidth && node.scrollWidth > node.clientWidth + 1) ||
              r.right > innerWidth + 1
            )
          })
          .map((node) => node.id || node.tagName)
      })
      assert.deepEqual(clipped, [], key + ' cuts off controls')
      await checkMapKeys(key, width, height, tab)
    }
  }
}
try {
  if (packed && !live) await serveArchive(page)
  await enter()
  await click('workshop')
  assert.equal(await el('stash').textContent(), '0 scrap')
  assert.ok(await el('fit-item').isDisabled())
  assert.equal(await page.locator('#inventory button').count(), 7)
  await snap('starting')
  await inspect()
  await snap('stock')
  const canvas = page.locator('#turntable canvas')
  await click('suit-patches')
  await inspect()
  assert.equal(
    await canvas.evaluate((el) =>
      (el.getContext('webgl2') ?? el.getContext('webgl'))?.isContextLost(),
    ),
    false,
    'Reopened preview must have a working graphics context',
  )
  await canvas.focus()
  const before = await canvas.screenshot()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowUp')
  assert.ok(!before.equals(await canvas.screenshot()), 'Reloaded model should rotate')
  await snap('reopened')
  await row('noise').click()
  assert.ok(await el('fit-item').isDisabled())
  assert.match(await el('item-effect').textContent(), /Rime Station/)
  await snap('preview')
  await row('gold').click()
  assert.equal(await el('item-effect').textContent(), 'Defeat the Last Press.')
  await canvas.focus()
  await page.keyboard.press('Home')
  await row('access').focus()
  await page.keyboard.press('Enter')
  assert.equal(await el('item-name').textContent(), 'All Access')
  assert.match(await el('item-effect').textContent(), /all four amps.*Last Press.*one run/i)
  assert.equal(await el('fit-item').textContent(), 'Locked')
  assert.ok(await el('fit-item').isDisabled())
  assert.equal(await row('stock').locator('small').textContent(), 'Equipped')
  await canvas.focus()
  await fitted()
  const firstAccess = await canvas.screenshot()
  await checkRotation(canvas)
  assert.ok(firstAccess.equals(await canvas.screenshot()), 'Selected finish changed after a redraw')
  await snap('locked-access')
  await page.evaluate(() => {
    const press = (selector) => document.querySelector(selector).click()
    for (let n = 0; n < 2; n++) {
      press('#suit-patches')
      press('#gun-finishes')
      press('[data-item="noise"]')
      press('[data-item="access"]')
    }
  })
  await fitted()
  assert.match(await el('turntable-note').textContent(), /Drag/, 'Preview signaled ready too soon')
  await canvas.focus()
  await page.keyboard.press('Home')
  const last = await canvas.screenshot()
  await row('stock').focus()
  await page.keyboard.press('Enter')
  await canvas.focus()
  assert.ok(!last.equals(await canvas.screenshot()), 'Selected finish never applied')
  await row('access').focus()
  await page.keyboard.press('Enter')
  await canvas.focus()
  await fitted()
  assert.ok(last.equals(await canvas.screenshot()), 'Reload lost the last finish selected')
  await size(375, 780)
  await snap('phone')
  await size(812, 375)
  await snap('short')
  await size(1280, 720)
  await page.keyboard.press('Escape')
  await el('bench').waitFor({ state: 'hidden' })
  await click('loadout')
  await page.locator('[data-option="road"]').click()
  await page.locator('[data-option="saw"]').click()
  await snap('rig')
  await click('back')
  assert.equal((await career()).starter, 'saw')
  assert.equal((await career()).difficulty, 'road')
  await snap('menu')
  await page.evaluate(
    ([key, skins]) => {
      const data = JSON.parse(localStorage.getItem(key))
      localStorage.setItem(
        key,
        JSON.stringify({ ...data, skins, scrap: 250, clears: 1, chain: 24, best: 1136 }),
      )
    },
    [careerKey, finishIds],
  )
  await enter()
  await click('workshop')
  await row('plate').click()
  assert.match(await el('fit-item').textContent(), /Unlock & equip/)
  await snap('offer')
  await click('fit-item')
  assert.equal((await career()).scrap, 20)
  await snap('plate')
  await row('slugs').click()
  assert.ok(await el('fit-item').isDisabled())
  await inspect()
  for (const id of finishIds) {
    await row(id).click()
    await fitted()
    await snap('coat-' + id)
    if (id === 'access') {
      assert.equal(await el('fit-item').textContent(), 'Equip finish')
      await canvas.focus()
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => document.activeElement.id), 'fit-item')
      await page.keyboard.press('Enter')
      assert.equal(await row(id).locator('small').textContent(), 'Equipped')
      assert.ok(await el('fit-item').isDisabled())
      assert.equal(await page.evaluate(() => document.activeElement.dataset.item), id)
    } else if (id !== 'stock') await click('fit-item')
    assert.equal((await career()).paint, id)
    await click('leave-bench')
    await click('play')
    await el('run-hud').waitFor()
    await page.waitForFunction(() => document.querySelector('#count').textContent === '6')
    await page.waitForTimeout(300)
    assert.equal(await el('hp').textContent(), '125')
    await snap('play-' + id)
    await page.keyboard.press('Tab')
    await click('chart-gear')
    assert.match(await el('chart-loadout').textContent(), /Road Steel/)
    assert.match(await el('chart-loadout').textContent(), /Razor Halo/)
    if (id === 'stock') await snap('gear')
    await click('chart-amps')
    await page.locator('.chart-amp:enabled').first().click()
    await snap('pin')
    if (id === 'stock') await mapLayout()
    await page.keyboard.press('Tab')
    await el('run-pin').waitFor()
    assert.match(await el('run-pin').textContent(), /Amp/)
    await page.keyboard.press('Escape')
    assert.ok(await el('workshop').isHidden())
    assert.equal((await career()).scrap, 20)
    if (id === finishIds.at(-1)) break
    await click('restart')
    assert.ok(await el('run-pin').isHidden())
    await page.keyboard.press('Escape')
    await enter()
    await click('workshop')
    await inspect()
  }
  await enter()
  const profile = await career()
  assert.equal(profile.paint, 'gold')
  assert.equal(profile.patch, 'plate')
  assert.equal(profile.scrap, 20)
  assert.equal(profile.starter, 'saw')
  assert.match(await el('loadout').textContent(), /Razor Halo/)
  await click('workshop')
  await click('fit-item')
  assert.equal((await career()).patch, null)
  await click('leave-bench')
  await click('play')
  await el('run-hud').waitFor()
  assert.equal(await el('hp').textContent(), '100')
  assert.deepEqual(errors, [])
  console.log(
    'Checked every finish in the workshop and in combat, all purchases, pause, pins, restart, gear, and reload.',
  )
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
