import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'
import { archiveRoot, serveArchive } from './encore-archive.mjs'
import { stats, watchDraws } from './encore-draws.mjs'

const { values } = parseArgs({
  options: {
    lite: { type: 'boolean' },
    draws: { type: 'boolean' },
    seed: { type: 'string', default: '123' },
    seconds: { type: 'string', default: '580' },
  },
})
const seed = Number(values.seed),
  seconds = Number(values.seconds)
assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff)
assert.ok(Number.isInteger(seconds) && seconds >= 10 && seconds <= 600)
const source = readFileSync('scripts/model-review/house/main.ts', 'utf8')
const result = await build({
  stdin: {
    loader: 'ts',
    resolveDir: resolve('scripts/model-review/house'),
    contents:
      source +
      `
    import {livePilot} from '../../../tests/encore-route.mjs'
    const pilot=livePilot()
    let started=0, frameMs=0
    engine.onBeginFrameObservable.add(()=>{ started=performance.now() })
    engine.onEndFrameObservable.add(()=>{ frameMs=performance.now()-started })
    window.timing=()=>({ frameMs, mode:state, effects:g.run.fx.length,
      enemies:g.foes.filter(f=>f.live&&f.hp>0).length,
      drops:g.run.drops.length, x:g.player.x,z:g.player.z, yaw:g.yaw })
    window.advise = () => pilot(g)
    window.inspectRun = () => ({
      result: g.result, time: g.time, hp: g.hp, weapon: g.weapon, jawShots: g.shots, kills: g.run.kills,
      seed: g.run.seed, difficulty: g.run.difficulty, starter: g.run.starter, spent:g.spent,
      wave: g.run.wave+1, level:g.run.level, manual: g.run.manual, shards:g.run.shards.length, boss:g.run.boss
    })
  `,
  },
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
})

function walkthrough({ seed, seconds }) {
  const canvas = document.querySelector('canvas'),
    draft = document.getElementById('draft')
  const trigger = (event, on) => (on ? canvas : window).dispatchEvent(new MouseEvent(event))
  const key = (code, on) =>
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }))
  const tap = (code) => {
    key(code, true)
    key(code, false)
  }
  function move({ dx, dy, forward, side, sprint, dodge, jump, melee, fire, equip }) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 96))
    for (let i = 1; i <= steps; i++) {
      const part = (d) => Math.round((d * i) / steps) - Math.round((d * (i - 1)) / steps)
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
    if (equip) tap(equip === 'jaw' ? 'Digit1' : 'Digit2')
    trigger(fire ? 'mousedown' : 'mouseup', fire)
  }
  const elapsed = [],
    upgrades = [],
    calls = [],
    triangles = [],
    stalls = [],
    longFrames = [],
    perWave = []
  if (PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')) {
    const observer = new PerformanceObserver((entries) => {
      for (const e of entries.getEntries()) {
        longFrames.push({
          at: Math.round(e.startTime),
          duration: e.duration,
          layout: e.styleAndLayoutStart
            ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart)
            : 0,
          scripts: e.scripts.map((s) => [s.invoker, Math.round(s.duration)]),
        })
        if (longFrames.length === 30) return observer.disconnect()
      }
    })
    observer.observe({ type: 'long-animation-frame' })
  }
  const weapons = new Set()
  let previous,
    offer = false,
    lastInput = -1,
    lastWave = 0,
    shotgunShots = 0,
    spent = 0,
    maxShards = 0
  const gl = canvas.getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const renderer = gl?.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  function record(stamp, state) {
    const sample = window.takeDraws?.()
    if (!offer && previous !== undefined) {
      const dt = stamp - previous
      elapsed.push(dt)
      perWave[state.wave - 1] ??= []
      perWave[state.wave - 1].push(dt)
      if (dt > 50 && stalls.length < 30)
        stalls.push({
          at: Math.round(previous),
          ms: dt,
          time: state.time,
          weapon: state.weapon,
          wave: state.wave,
          shards: state.shards,
          ...sample,
          ...window.timing(),
        })
      if (sample) {
        calls.push(sample.calls)
        triangles.push(sample.triangles)
      }
    }
    previous = stamp
    shotgunShots += Math.max(0, state.spent - spent)
    spent = state.spent
    maxShards = Math.max(maxShards, state.shards)
    weapons.add(state.weapon)
    if (state.wave !== lastWave) {
      lastWave = state.wave
      console.log(
        'Wave ' +
          state.wave +
          ' at ' +
          Math.round(state.time) +
          's, ' +
          state.hp +
          ' HP, ' +
          state.kills +
          ' kills',
      )
    }
  }
  function choose() {
    const { pick, card } = window.advise()
    if (document.querySelectorAll('#cards button')[pick]?.dataset.card !== card)
      throw Error('Wrong draft action')
    upgrades.push(card)
    tap('Digit' + (pick + 1))
    lastInput = -1
  }
  const now = Date.now
  Date.now = () => seed
  document.getElementById('play').click()
  Date.now = now
  return new Promise((resolve, reject) => {
    const started = performance.now()
    const frame = (stamp) => {
      try {
        const state = window.inspectRun()
        if (document.hidden) throw Error('Hidden page')
        record(stamp, state)
        if (state.time >= seconds || state.result !== 'playing') {
          trigger('mouseup', false)
          resolve({
            renderer,
            state,
            upgrades,
            weapons: [...weapons],
            shotgunShots,
            maxShards,
            elapsed,
            calls,
            triangles,
            stalls,
            longFrames,
            perWave,
            wall: stamp - started,
          })
          return
        }
        offer = draft.open
        if (offer) choose()
        else if (document.pointerLockElement !== canvas) throw Error('Lost virtual pointer')
        else if (state.time - lastInput >= 0.06) {
          move(window.advise())
          lastInput = state.time
        }
        requestAnimationFrame(frame)
      } catch (error) {
        reject(error)
      }
    }
    requestAnimationFrame(frame)
  })
}

const viewport = { width: 1920, height: 1080 }
const { browser, page } = await backgroundPage({ viewport })
try {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.text().startsWith('Wave ')) console.log(e.text())
  })
  await serveArchive(page)
  await page.route(archiveRoot + 'game.js*', (r) =>
    r.fulfill({
      body: Buffer.from(result.outputFiles[0].contents),
      contentType: 'text/javascript',
    }),
  )
  await openGame(page, archiveRoot + (values.lite ? '#lite' : ''))
  await page.locator('#play:enabled').waitFor({ timeout: 120000 })
  assert.equal(await page.locator('#play').textContent(), 'Start run')
  if (values.draws) await page.evaluate(watchDraws)
  const { elapsed, perWave, calls, triangles, ...run } = await Promise.race([
    page.evaluate(walkthrough, { seed, seconds }),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Concert timed out')), seconds * 1500 + 30000).unref(),
    ),
  ])
  assert.deepEqual(errors, [])
  assert.equal(run.state.seed, seed)
  assert.ok(run.state.jawShots && run.state.kills, 'No combat')
  const sample = (frames) => {
    const distribution = stats(frames)
    return {
      fps: Math.round((100000 * frames.length) / frames.reduce((a, b) => a + b, 0)) / 100,
      p95: distribution.p95,
      p99: distribution.p99,
      max: distribution.max,
      over50: frames.filter((dt) => dt > 50).length,
    }
  }
  console.log(
    JSON.stringify({
      seed,
      viewport,
      lite: !!values.lite,
      ...run,
      overall: sample(elapsed),
      waves: perWave.map(sample),
      draws: calls.length ? stats(calls) : null,
      tris: triangles.length ? stats(triangles) : null,
    }),
  )
  if (seconds >= 550) {
    assert.ok(run.shotgunShots > 0, 'No shotgun fire')
    assert.equal(run.state.result, 'won')
  }
} finally {
  await browser.close()
}
