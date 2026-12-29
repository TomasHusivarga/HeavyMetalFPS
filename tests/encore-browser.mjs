import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { careerKey } from '../scripts/model-review/survival/career.ts'
import { backgroundPage, openGame } from './background-page.mjs'
import { archiveRoot, serveArchive } from './encore-archive.mjs'
import { doubleBill } from './encore-double-bill.mjs'
import { explore } from './encore-explore.mjs'
import { festivalRoute } from './encore-festival.mjs'
import { headliner } from './encore-headliner.mjs'
import { route, ticks } from './encore-route.mjs'
import { sideRoute } from './encore-side-route.mjs'
import { tour as circuitTour } from './encore-tour.mjs'

const lite = process.argv.includes('--lite')
const double = process.argv.includes('--double')
const switching = process.argv.includes('--switch')
const circuits = process.argv.includes('--circuits')
const overtime = process.argv.includes('--overtime')
const bill = process.argv.includes('--double-bill')
const access = bill || process.argv.includes('--headliner')
const stage = ['hammer', 'split', 'festival'].find((id) => process.argv.includes('--' + id))
const full = access || overtime || process.argv.includes('--full')
const live = process.argv.find((arg) => arg.startsWith('https://'))
const packed = !live && process.argv.includes('--package')
const origin =
  live ?? (packed ? archiveRoot : pathToFileURL('outputs/browser-demo/House-Lights.html').href)
const out =
  'outputs/qa/encore/' +
  (live ? 'live-' : packed ? 'package-' : '') +
  (lite ? 'lite' : 'play') +
  (double ? '-double' : '') +
  (switching ? '-switch' : '') +
  (overtime ? '-encore' : '') +
  (circuits ? '-circuits' : '') +
  (bill ? '-double-bill' : access ? '-headliner' : '') +
  (stage ? '-' + stage : '') +
  (process.argv.includes('--explore') ? '-explore' : '')
mkdirSync(out, { recursive: true })
const { browser, page } = await backgroundPage({ viewport: { width: 1280, height: 720 } })
const snap = (name) => page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
const errors = []
page.on('pageerror', (error) => {
  errors.push(error.message)
  console.error(error.stack?.slice(0, 600))
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text().slice(0, 400))
    if (errors.length < 8) console.error(errors.at(-1))
  }
})
const text = (id) => page.locator('#' + id).textContent()
const career = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), careerKey)
const click = (id) => page.locator('#' + id).evaluate((el) => el.click())
const frame = (n = 1, input = {}) =>
  page.evaluate(
    ([n, input]) => {
      for (let i = 0; i < n; i++) window.drive(input)
    },
    [n, input],
  )
const lock = async (expected, context) =>
  assert.equal(
    await page.evaluate(() => document.pointerLockElement === document.querySelector('canvas')),
    expected,
    context,
  )
function controlledClock(ticks) {
  let now = performance.now(),
    next = []
  performance.now = () => now
  window.requestAnimationFrame = (cb) => next.push(cb)
  const canvas = document.querySelector('canvas')
  const key = (code, on) =>
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }))
  function pickCard(pick, card) {
    const offer = document.getElementById('draft')
    const choice = document.querySelectorAll('#cards button')[pick]
    if (!offer.open || choice?.dataset.card !== card)
      throw new Error(
        'Expected ' + card + ', saw ' + (offer.open ? choice?.dataset.card : 'no draft'),
      )
    const code = 'Digit' + (pick + 1)
    key(code, true)
    key(code, false)
  }
  function move({ dx = 0, dy = 0, forward = 0, side = 0, sprint, dodge, jump, melee, use, equip }) {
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
      KeyD: side > 0,
      KeyA: side < 0,
      ShiftLeft: sprint,
    }))
      key(code, on)
    for (const [code, on] of Object.entries({
      KeyQ: dodge,
      Space: jump,
      KeyF: melee,
      KeyE: use,
      Digit1: equip === 'jaw',
      Digit2: equip === 'shotgun',
    })) {
      if (on) {
        key(code, true)
        key(code, false)
      }
    }
  }
  window.drive = (input = {}) => {
    const { fire, pick, card } = input
    if (pick !== undefined) return pickCard(pick, card)
    move(input)
    if (fire) canvas.dispatchEvent(new MouseEvent('mousedown'))
    now += (ticks * 1000) / 120
    const frame = next
    next = []
    for (const cb of frame) cb(now)
    if (fire) window.dispatchEvent(new MouseEvent('mouseup'))
  }
}

async function standStill(switchGame = false) {
  const title = await page.evaluate((switchGame) => {
    for (let i = 0; i < 3000; i++) {
      if (document.getElementById('draft').open) document.querySelector('#cards button').click()
      if (!document.getElementById('veil').hidden) {
        const heading = document.querySelector('h1').textContent
        if (switchGame) document.getElementById('tracks').click()
        return heading
      }
      window.drive()
    }
  }, switchGame)
  assert.equal(title, 'You died', 'Standing still should eventually be lethal')
}

async function switchAfterDeath() {
  const audio = () => page.evaluate(() => window.playback?.state)
  await page.waitForFunction(() => window.playback?.state === 'running', null, { polling: 50 })
  await standStill(true)
  await page.waitForFunction(() => !document.querySelector('#play').disabled, null, {
    polling: 100,
    timeout: 120000,
  })
  assert.equal(await text('play'), 'Enter the pit')
  assert.equal(await audio(), 'suspended', 'Switching during the last cue left game audio running')
  await click('play')
  await frame()
  await page.waitForFunction(() => window.playback.state === 'running', null, { polling: 50 })
  await lock(true)
  await page.keyboard.press('Escape')
  await lock(false)
  await page.waitForFunction(() => window.playback.state === 'suspended', null, { polling: 50 })
}

async function nextSet({ encore, bank, kills }) {
  assert.equal(await page.locator('h1').textContent(), 'Set clear')
  assert.equal(await text('run-kills'), kills + ' kills')
  const profile = await career()
  assert.equal(profile.clears, 1)
  assert.equal(profile.scrap, Math.floor(bank * 1.25))
  assert.equal(profile.encore, encore - 1)
  assert.match(await text('play'), /Encore/)
  await snap('clear-' + encore)
  await click('play')
  await lock(true)
  assert.equal(await text('run-clock'), '2:00')
  assert.equal(await text('run-encore'), 'Encore ' + encore)
  assert.equal(await text('run-wave'), 'Wave 1 / 3')
}

function captureAt(i, count, length) {
  return i % 400 < count || i >= length - 1 || (i >= 6440 && i < 6700 && i % 60 < count)
}

function batchLength(frames, i) {
  if (frames[i].pick !== undefined) return 1
  const limit = Math.min(20, frames.length - i)
  const end = frames.slice(i, i + limit).findIndex((f) => f.pick !== undefined || f.encore)
  return end < 0 ? limit : end
}

async function checkPrizes() {
  const tiles = page.locator('#payout button')
  assert.deepEqual(await tiles.allTextContents(), [
    'Hot Wax',
    'White Noise',
    'Blackwater',
    'Bloodwood',
    'Last Press',
    'All Access',
  ])
  for (const [width, height] of [
    [640, 360],
    [320, 568],
    [375, 780],
    [768, 480],
    [800, 600],
    [1024, 576],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => window.dispatchEvent(new Event('resize')))
    await frame()
    const cut = await page.locator('#veil').evaluate((panel) => {
      const rect = (id) => panel.querySelector(id).getBoundingClientRect()
      const links = [...panel.querySelectorAll('#payout button')]
      return {
        outside: links
          .filter((b) => {
            const r = b.getBoundingClientRect()
            return (
              r.left < 0 ||
              r.right > innerWidth ||
              r.top + panel.scrollTop < 0 ||
              b.scrollWidth > b.clientWidth + 1
            )
          })
          .map((b) => b.textContent),
        overlap: rect('#veil > footer').top < rect('#backstage').bottom - 1,
        canReachTop: rect('#tag').top + panel.scrollTop >= 0,
      }
    })
    await snap('victory-' + width)
    assert.deepEqual(cut, { outside: [], overlap: false, canReachTop: true }, 'Result at ' + width)
  }
}

async function fitReward(saved) {
  assert.deepEqual(saved.skins.toSorted(), [
    'access',
    'gold',
    'noise',
    'stock',
    'water',
    'wax',
    'wood',
  ])
  await checkPrizes()
  await click('workshop')
  assert.equal(await text('item-name'), 'All Access')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'fit-item')
  await page.keyboard.press('Enter')
  assert.equal(await text('fit-item'), 'Equipped')
  await click('leave-bench')
  assert.deepEqual(await career(), { ...saved, paint: 'access' })
  await page.locator('#payout button').first().focus()
  await page.keyboard.press('Enter')
  assert.equal(await text('item-name'), 'Hot Wax')
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Hot Wax')
}

function playthrough() {
  if (bill) return doubleBill()
  return access ? headliner() : route(overtime ? 2 : 0)
}

async function tour() {
  const { frames, stats } = playthrough()
  assert.equal(stats.result, 'won')
  const start = performance.now()
  let seen = 0
  let warning = false
  for (let i = 0; i < frames.length; ) {
    if (frames[i].encore) {
      await nextSet(frames[i++])
      continue
    }
    const count = batchLength(frames, i)
    if (frames[i].pick !== undefined) {
      if (++seen <= 3) await snap('reward-' + seen)
      await lock(false, 'Expected a draft at input ' + i + ' for ' + frames[i].card)
    }
    const status = await page.evaluate(
      (batch) => {
        for (const f of batch) window.drive(f)
        const read = (id) => document.getElementById(id).textContent
        return [
          read('run-clock'),
          read('hp'),
          read('run-level'),
          read('run-kills'),
          read('run-health'),
          !document.getElementById('run-mortar').hidden,
        ]
      },
      frames.slice(i, i + count),
    )
    if (status.pop() && !warning) {
      warning = true
      await snap('mortar')
    }
    if (captureAt(i, count, frames.length)) {
      console.log(i, Math.round((performance.now() - start) / 1000), ...status)
      await snap('wave-' + i)
    }
    i += count
    if (errors.length) throw Error(errors[0])
  }
  assert.equal(seen, stats.offers)
  assert.ok(warning, 'Expected a visible mortar warning during the run')
  assert.equal(await text('hp'), String(stats.hp))
  assert.equal(await text('run-kills'), stats.kills + ' kills')
  assert.equal(await page.locator('h1').textContent(), 'Set clear')
  if (bill) assert.match(await text('story'), /Stage Dive.*Fork Shot/)
  await snap('victory')
  await checkPayout(stats)
  console.log(stats)
}

async function checkPayout(stats) {
  const saved = await career()
  assert.equal(saved.scrap, Math.floor(stats.bank * 1.25))
  assert.equal(saved.encore, overtime ? 2 : 0)
  assert.equal(saved.clears, 1)
  assert.ok(saved.skins.includes('gold'))
  if (access) await fitReward(saved)
  await click('restart')
  await frame(2)
  assert.equal(await text('run-clock'), '8:00')
  assert.equal(await text('run-level'), 'Lv 1')
  assert.equal(await text('run-kills'), '0 kills')
  assert.deepEqual(await career(), access ? { ...saved, paint: 'access' } : saved)
  if (access) {
    await snap('reward-equipped')
    await frame(1, { fire: true })
    await frame()
    await snap('reward-shot')
  }
}

async function breakAction() {
  const check = async (label, loaded) => {
    assert.equal(await text('count'), String(loaded), label)
    await snap(label)
  }
  await frame(1, { equip: 'shotgun' })
  await frame(19)
  assert.equal(await text('current'), 'Shotgun')
  await check('ready', 2)
  await frame(1, { fire: true })
  await check('first', 1)
  await frame(3)
  await check('kick', 1)
  await frame(18)
  await check('recover', 1)
  await frame(1, { fire: true })
  await check('second', 0)
  await frame(20)
  assert.equal(await text('cue'), 'Reloading')
  await frame(15)
  await check('break', 0)
  await frame(6)
  await check('eject', 0)
  await frame(5)
  await check('clear', 0)
  await frame(11)
  await check('insert', 0)
  await frame(7)
  await check('seated', 1)
  await frame(6)
  await check('both', 2)
  assert.equal(await text('cue'), 'Reloading')
  await frame(19)
  assert.notEqual(await text('cue'), 'Reloading')
  await check('shut', 2)
  await frame(1, { fire: true })
  await frame(20)
  await page.keyboard.press('r')
  await frame(21)
  await check('topoff', 1)
  await frame(48)
  await check('latched', 2)
  await frame(1, { dy: 700 })
  await frame(4)
  await check('down', 2)
  await page.keyboard.down('c')
  await frame(14)
  await check('crouch', 2)
  await page.keyboard.up('c')
  await frame(1, { equip: 'jaw', dy: -700 })
  await frame(19)
  assert.equal(await text('current'), 'Jawbreaker')
  await check('swap', 6)
}

async function playStages(id) {
  const fullStage = id === 'festival'
  const first = id === 'hammer' ? 0 : 1
  const names = ['Drop Hammer', 'Split Rail']
  const prizes = ['Stage Dive', 'Fork Shot']
  const { frames, marks, stats } = fullStage ? festivalRoute() : sideRoute(id)
  await page.keyboard.press('Tab')
  await lock(false)
  const marker = page.locator('.chart-marker[data-kind=stage]')
  assert.equal(await marker.count(), 2)
  await marker.nth(first).evaluate((el) => el.click())
  assert.ok(await page.locator('#chart-stages').isVisible())
  assert.ok((await text('chart-pin')).includes(names[first]))
  assert.equal(await page.locator('.chart-stage').nth(first).getAttribute('aria-pressed'), 'true')
  await snap('pinned')
  await page.keyboard.press('Tab')
  assert.ok((await text('run-pin')).includes(names[first]))
  await lock(true)
  let cursor = 0
  const sequence = fullStage
    ? {
        split: marks.split,
        fork: marks.fork,
        arc: marks.fork + 2,
        arrival: marks.arrival,
        use: marks.use,
        hammer: marks.hammer,
        dive: marks.dive,
      }
    : {
        arrival: marks.arrival,
        use: marks.use,
        wind: marks.wind,
        lift: marks.attack - 4,
        attack: marks.attack,
        projectiles: marks.attack + 3,
        beat: marks.attack + 9,
        claimed: marks.claimed,
      }
  for (const [name, stop] of Object.entries(sequence)) {
    while (cursor < stop) {
      const next = Math.min(cursor + 15, stop)
      await page.evaluate(
        (batch) => {
          for (const input of batch) window.drive(input)
        },
        frames.slice(cursor, next),
      )
      cursor = next
    }
    await snap(name)
    if (name === 'use') {
      assert.ok(await page.locator('#run-pin').isHidden())
      assert.ok(await page.locator('#run-rival').isVisible())
      assert.ok((await text('run-name')).startsWith(names[fullStage ? 0 : first]))
    }
    if (name === 'dive') {
      assert.ok(await page.locator('#run-dive:not(.ready)').isVisible())
      assert.ok(
        await page.locator('#run-prize').isVisible(),
        'Choosing an upgrade hid the new B-side',
      )
      assert.match(await text('run-prize'), /Stage Dive.*25/)
    }
  }
  assert.equal(cursor, frames.length)
  assert.equal(await text('hp'), String(stats.hp))
  assert.equal(await text('run-kills'), stats.kills + ' kills')
  assert.ok(await page.locator('#run-rival').isHidden())
  assert.equal(await page.locator('#run-dive').isVisible(), fullStage || first === 0)
  await lock(true)
  if (fullStage) {
    await frame(2)
    await snap('impact')
    await frame(2)
    await snap('shock')
  }
  await page.keyboard.press('Tab')
  await click('chart-sides')
  const won = fullStage ? prizes : [prizes[first]]
  assert.deepEqual(await page.locator('.chart-stage:disabled strong').allTextContents(), won)
  assert.equal(await marker.count(), 2 - won.length)
  await snap('won')
  await click('chart-gear')
  for (const prize of won) assert.ok((await text('chart-loadout')).includes(prize))
  await snap('earned')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Escape')
  for (const prize of won) assert.ok((await text('story')).includes(prize))
  await snap('paused')
  await click('restart')
  await frame()
  assert.ok(await page.locator('#run-dive').isHidden())
  assert.ok(await page.locator('#run-prize').isHidden())
  await page.keyboard.press('Tab')
  await click('chart-sides')
  assert.equal(await page.locator('.chart-stage:enabled').count(), 2)
  await page.keyboard.press('Tab')
  await lock(true)
  console.log(stats)
}

async function detour() {
  const { frames, marks, stats } = circuits ? circuitTour() : explore()
  await page.keyboard.press('Tab')
  await page
    .locator('.chart-amp')
    .first()
    .evaluate((e) => e.click())
  await page.keyboard.press('Tab')
  assert.match(await text('run-pin'), /Amp/)
  let cursor = 0
  for (const [name, stop] of Object.entries(marks)) {
    for (; cursor < stop; ) {
      const next = Math.min(cursor + 20, stop)
      await page.evaluate(
        (batch) => {
          for (const input of batch) window.drive(input)
        },
        frames.slice(cursor, next),
      )
      cursor = next
    }
    await snap(name)
    if (name.endsWith('Draft')) await lock(false)
  }
  assert.equal(cursor, frames.length)
  assert.equal(await text('hp'), String(stats.hp))
  assert.equal(await text('run-kills'), stats.kills + ' kills')
  assert.ok(await page.locator('#run-pin').isHidden())
  await lock(true)
  await page.keyboard.press('Tab')
  await snap('circuit-map')
  if (circuits) {
    assert.match(await page.locator('.chart-stats').textContent(), /Vaults · 4 of 4/)
    assert.deepEqual(await page.locator('.chart-amp:disabled strong').allTextContents(), [
      'White Heat',
      'Dead Signal',
      'Blood Pump',
      'Thorn Crown',
    ])
  }
  await click('chart-gear')
  await snap('circuit-gear')
  if (circuits) {
    const power = page.locator('#chart-loadout .chart-power')
    assert.equal(await power.locator('span').textContent(), 'Roadie · Lv ' + stats.level)
    assert.equal(await power.locator('b').textContent(), Math.floor(stats.bank * 1.25) + ' scrap')
  }
  await page.keyboard.press('Tab')
  assert.equal(await career(), null)
  if (circuits) {
    console.log(stats)
    return
  }
  await standStill()
  await snap('death')
  const saved = await career()
  assert.ok(saved.scrap >= Math.floor(stats.bank * 1.25))
  assert.deepEqual(saved.skins, ['stock', 'wax'])
  await click('workshop')
  assert.equal(await text('item-name'), 'Hot Wax')
  await click('fit-item')
  assert.equal((await career()).paint, 'wax')
  await click('suit-patches')
  await click('fit-item')
  assert.equal((await career()).patch, 'magnet')
  assert.equal((await career()).scrap, saved.scrap - 20)
  await click('leave-bench')
  await click('restart')
  await frame(13)
  await snap('earned')
  await page.keyboard.press('Tab')
  await click('chart-gear')
  assert.match(await text('chart-loadout'), /Grave Magnet/)
  console.log(stats)
}

try {
  if (packed) await serveArchive(page)
  const start = performance.now()
  await openGame(page, origin + (lite ? '#lite' : ''))
  await page.waitForFunction(() => !document.querySelector('#play').disabled, null, {
    timeout: 120000,
  })
  console.log('ready', Math.round(performance.now() - start), await text('play'))
  assert.equal(await text('play'), 'Start run', errors.join('\n'))
  await page.evaluate(() => document.fonts.ready)
  await snap('menu')
  await page.locator('#loadout').click()
  await snap('setup')
  assert.equal(await page.locator('#rigs button').count(), 5)
  assert.equal(await page.locator('#difficulty button').count(), 3)
  if (stage) await page.locator('#difficulty [data-option=road]').click()
  await page.locator('#back').click()
  if (switching)
    await page.evaluate(() => {
      const resume = AudioContext.prototype.resume
      AudioContext.prototype.resume = function () {
        window.playback = this
        return resume.call(this)
      }
    })
  await page.evaluate(controlledClock, double ? 2 : ticks)
  await page.waitForTimeout(160)
  await page.evaluate(() => {
    const saved = Date.now
    Date.now = () => 123
    document.getElementById('play').click()
    Date.now = saved
  })
  await lock(true)
  if (switching) await switchAfterDeath()
  else if (double) await breakAction()
  else if (stage) await playStages(stage)
  else if (circuits || process.argv.includes('--explore')) await detour()
  else if (full) await tour()
  else {
    await frame(12)
    await snap('first')
    assert.equal(await text('run-clock'), '8:00')
    await frame(7, { fire: true })
    await snap('shot')
    await frame(20)
    await snap('support')
    assert.notEqual(await text('count'), '6')
    const time = await text('run-clock')
    await page.keyboard.press('Tab')
    await lock(false)
    await snap('map')
    await frame(20)
    assert.equal(await text('run-clock'), time)
    await page.keyboard.press('Tab')
    await lock(true)
    await page.keyboard.press('Escape')
    await snap('paused')
    await lock(false)
    await click('restart')
    await frame()
    assert.equal(await text('hp'), '100')
    assert.equal(await text('count'), '6')
    assert.equal(await text('run-level'), 'Lv 1')
    assert.equal(await text('run-kills'), '0 kills')
  }
  assert.deepEqual(errors, [])
  console.log(out, 'ok')
} finally {
  await browser.close()
}
