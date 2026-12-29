import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { isAbsolute, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { stats as distribution, watchDraws } from './encore-draws.mjs'
import { formatTime, remainingSeconds, waveCount } from '../scripts/model-review/survival/run.ts'
import { backgroundPage, openGame } from './background-page.mjs'
import { route, ticks } from './encore-route.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { lite: { type: 'boolean' }, draws: { type: 'boolean' } },
})
assert.ok(positionals.length <= 1)
const build = positionals[0] ?? 'outputs/browser-demo/House-Lights.html'
const file = realpathSync(build)
const local = relative(realpathSync('outputs'), file)
assert.ok(!isAbsolute(local) && !local.startsWith('..' + sep) && /\.html$/i.test(file))
const url = pathToFileURL(file)
if (values.lite) url.hash = 'lite'

const sampleMs = 12000
const inputsNeeded = Math.ceil((sampleMs * 120) / (ticks * 1000))
const candidates = []
const { frames, stats } = route(2, (g, frame, live) => {
  const r = g.run
  if (r.loops !== 2 || remainingSeconds(r) <= 1) return
  candidates.push({
    frame,
    live,
    paused: !!r.offer,
    state: {
      encore: `Encore ${r.loops}`,
      clock: formatTime(remainingSeconds(r)),
      wave: 'Wave ' + (r.wave + 1) + ' / ' + waveCount(r),
      level: 'Lv ' + r.level,
      hp: g.hp,
      kills: r.kills,
      ammo: g.loaded,
    },
  })
})
assert.equal(stats.seed, 123)
assert.equal(stats.result, 'won')
let selected,
  peak = 0,
  totalLive = 0
for (let i = 0; i < candidates.length; i++) {
  totalLive += candidates[i].live
  if (i < inputsNeeded) continue
  const start = candidates[i - inputsNeeded]
  totalLive -= start.live
  if (!start.paused && totalLive > peak) {
    selected = start
    peak = totalLive
  }
}
assert.ok(selected && peak / inputsNeeded >= 10, 'No sustained late-wave crowd to measure')
const checkpoint = selected.frame
const viewport = { width: 1920, height: 1080 }

async function prepare({ ticks, seed }) {
  const canvas = document.querySelector('canvas')
  const play = document.getElementById('play')
  const draft = document.getElementById('draft')
  const key = (code, on) =>
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }))
  const tap = (code) => {
    key(code, true)
    key(code, false)
  }
  const fire = (on) =>
    (on ? canvas : window).dispatchEvent(new MouseEvent(on ? 'mousedown' : 'mouseup'))
  function move({ dx, dy, forward, side, sprint, dodge, jump, melee, use, equip }) {
    const samples = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 96))
    for (let i = 1; i <= samples; i++) {
      const part = (d) => Math.round((d * i) / samples) - Math.round((d * (i - 1)) / samples)
      document.dispatchEvent(
        new MouseEvent('mousemove', { movementX: part(dx), movementY: part(dy) }),
      )
    }
    key('KeyW', forward > 0)
    key('KeyS', forward < 0)
    key('KeyD', side > 0)
    key('KeyA', side < 0)
    key('ShiftLeft', sprint)
    if (dodge) tap('KeyQ')
    if (jump) tap('Space')
    if (melee) tap('KeyF')
    if (use) tap('KeyE')
    if (equip) tap(equip === 'jaw' ? 'Digit1' : 'Digit2')
  }
  function snapshot() {
    const read = (id) => document.getElementById(id).textContent
    return {
      encore: read('run-encore'),
      clock: read('run-clock'),
      wave: read('run-wave'),
      level: read('run-level'),
      hp: Number(read('hp')),
      kills: parseInt(read('run-kills'), 10),
      ammo: Number(read('count')),
    }
  }
  const nativeFrame = window.requestAnimationFrame
  let queue = []
  let now = performance.now()
  performance.now = () => now
  window.requestAnimationFrame = (cb) => queue.push(cb)
  await new Promise((resolve) => nativeFrame.call(window, resolve))
  const date = Date.now
  Date.now = () => seed
  play.click()
  Date.now = date
  tap('KeyM')
  function choice(input) {
    const card = document.querySelectorAll('#cards button')[input.pick]
    if (!draft.open || card?.dataset.card !== input.card)
      throw new Error('Route diverged at ' + JSON.stringify(snapshot()))
    tap('Digit' + (input.pick + 1))
  }
  window.replay = (batch) => {
    for (const input of batch) {
      if (input.pick !== undefined) {
        choice(input)
        continue
      }
      if (draft.open || document.pointerLockElement !== canvas)
        throw new Error('Replay interrupted at ' + JSON.stringify(snapshot()))
      move(input)
      if (input.fire) fire(true)
      now += (ticks * 1000) / 120
      const pending = queue
      queue = []
      for (const cb of pending) cb(now)
      if (input.fire) fire(false)
    }
  }
  window.restore = () => {
    tap('KeyM')
    tap('Escape')
    delete performance.now
    window.requestAnimationFrame = nativeFrame
    for (const cb of queue) requestAnimationFrame(cb)
    queue = []
    if (play.textContent !== 'Resume' || document.pointerLockElement)
      throw new Error('Expected pause at checkpoint')
    return snapshot()
  }
  function sample(drawCalls, submittedTriangles) {
    if (
      document.hidden ||
      document.pointerLockElement !== canvas ||
      document.getElementById('hud').hidden
    )
      throw new Error('Combat interrupted at ' + JSON.stringify(snapshot()))
    if (window.takeDraws) {
      const { calls, triangles } = window.takeDraws()
      drawCalls.push(calls)
      submittedTriangles.push(triangles)
    }
  }
  function upgrade(upgrades) {
    while (draft.open && upgrades.length < 8) {
      const button = document.querySelector('#cards button')
      upgrades.push(button.dataset.card)
      button.click()
    }
    if (draft.open) throw new Error('Stuck in draft')
    fire(true)
  }
  window.measure = async ({ inputs, sampleMs }) => {
    const next = () => new Promise(requestAnimationFrame)
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const renderer = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
    // Let the engine discard the clock discontinuity and process the resize while paused.
    for (let i = 0; i < 4; i++) await next()
    if (performance.hasOwnProperty('now') || window.requestAnimationFrame !== nativeFrame)
      throw new Error('Native timing was not restored')
    play.click()
    const intervals = [],
      upgrades = []
    const drawCalls = [],
      submittedTriangles = []
    const before = snapshot()
    let ammo = before.ammo,
      shots = 0,
      index = 0,
      elapsed = 0
    let previous = await next()
    move(inputs[index++])
    fire(true)
    window.takeDraws?.()
    while (elapsed < sampleMs) {
      const stamp = await next()
      if (draft.open) {
        upgrade(upgrades)
        previous = await next()
        window.takeDraws?.()
        continue
      }
      sample(drawCalls, submittedTriangles)
      intervals.push(stamp - previous)
      elapsed += stamp - previous
      previous = stamp
      const loaded = Number(document.getElementById('count').textContent)
      if (loaded < ammo) shots += ammo - loaded
      ammo = loaded
      while ((index * ticks * 1000) / 120 <= elapsed && index < inputs.length) move(inputs[index++])
    }
    fire(false)
    return {
      before,
      after: snapshot(),
      upgrades,
      shots,
      intervals,
      drawCalls,
      submittedTriangles,
      renderer,
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    }
  }
}

const { browser, page } = await backgroundPage({ viewport: { width: 480, height: 270 } })
try {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const start = performance.now()
  await openGame(page, url.href)
  assert.equal(page.url(), url.href)
  await page.locator('#play:enabled').waitFor({ timeout: 120000 })
  assert.equal(await page.locator('#play').textContent(), 'Start run', errors.join('\n'))
  await page.evaluate(prepare, { ticks, seed: stats.seed })
  for (let i = 0; i < checkpoint; ) {
    if (frames[i].encore) {
      assert.match(await page.locator('#play').textContent(), /Encore/)
      await page.locator('#play').evaluate((button) => button.click())
      assert.equal(await page.locator('#run-encore').textContent(), 'Encore ' + frames[i].encore)
      i++
      continue
    }
    const batch = frames.slice(i, Math.min(i + 50, checkpoint))
    const breakAt = batch.findIndex((input) => input.encore)
    if (breakAt > 0) batch.length = breakAt
    await page.evaluate((batch) => window.replay(batch), batch)
    i += batch.length
    assert.deepEqual(errors, [])
  }
  const state = await page.evaluate(() => window.restore())
  assert.deepEqual(state, selected.state)
  if (values.draws) await page.evaluate(watchDraws)
  await page.setViewportSize(viewport)
  const setupMs = Math.round(performance.now() - start)
  const inputs = frames
    .slice(checkpoint)
    .filter((f) => f.pick === undefined)
    .slice(0, inputsNeeded)
  const { intervals, drawCalls, submittedTriangles, ...result } = await Promise.race([
    page.evaluate((options) => window.measure(options), { inputs, sampleMs }),
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Combat sample timed out')), 45000).unref()
    }),
  ])
  assert.deepEqual(errors, [])
  assert.deepEqual(result.buffer, [viewport.width, viewport.height])
  assert.notEqual(result.before.clock, result.after.clock)
  assert.ok(result.shots > 0 && result.after.kills > result.before.kills, 'No active combat')
  if (values.draws) assert.ok(submittedTriangles.some(Boolean), 'No WebGL triangles recorded')
  const round = (n) => Math.round(n * 100) / 100
  const total = intervals.reduce((a, b) => a + b, 0)
  console.log(
    JSON.stringify({
      scenario: 'second-encore-crowd',
      checkpoint,
      plannedMeanAttackers: round(peak / inputsNeeded),
      build,
      lite: !!values.lite,
      seed: stats.seed,
      setupMs,
      viewport,
      browser: browser.version(),
      ...result,
      sampleMs: Math.round(total),
      frames: intervals.length,
      fps: round((intervals.length * 1000) / total),
      frameMs: distribution(intervals),
      drawCalls: values.draws ? distribution(drawCalls) : null,
      submittedTriangles: values.draws ? distribution(submittedTriangles) : null,
      stallsOver50Ms: intervals.filter((ms) => ms > 50).length,
    }),
  )
} finally {
  await browser.close()
}
