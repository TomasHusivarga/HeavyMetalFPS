import assert from 'node:assert/strict'
import { realpathSync, statSync } from 'node:fs'
import { isAbsolute, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { backgroundPage, openGame } from './background-page.mjs'
import { stats as distribution, watchDraws } from './encore-draws.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: 'string', default: '1280x720' },
    lite: { type: 'boolean' },
    draws: { type: 'boolean' },
  },
})
assert.ok(positionals.length <= 1, 'Expected one build path or the live game URL')
assert.match(values.size, /^\d+x\d+$/)
const [width, height] = values.size.split('x').map(Number)
assert.ok(width >= 1280 && width <= 1920 && height >= 720 && height <= 1080)

function target(path = 'outputs/browser-demo/House-Lights.html') {
  if (path === 'https://tomashusivarga.github.io/HeavyMetalFPS/') return new URL(path)
  const file = realpathSync(path)
  const local = relative(realpathSync('outputs'), file)
  assert.ok(!isAbsolute(local) && !local.startsWith(`..${sep}`), 'Build must be inside outputs')
  assert.ok(/\.html$/i.test(file) && statSync(file).isFile(), 'Expected an HTML build')
  return pathToFileURL(file)
}

async function opening({ draws, warmupMs, sampleMs }) {
  const canvas = document.querySelector('canvas')
  const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  const draft = document.getElementById('draft')
  const hud = document.getElementById('hud')
  const upgrades = []
  const stalls = []

  function snapshot() {
    return {
      clock: document.getElementById('run-clock').textContent,
      hp: document.getElementById('hp').textContent,
      kills: document.getElementById('run-kills').textContent,
      heapBytes: performance.memory?.usedJSHeapSize ?? null,
    }
  }
  async function frame(previous) {
    await new Promise(requestAnimationFrame)
    const picking = draft.open
    if (picking) {
      const card =
        document.querySelector('#cards [data-card="driver"]') ??
        document.querySelector('#cards button')
      upgrades.push(card.dataset.card)
      card.click()
    }
    if (hud.hidden || document.pointerLockElement !== canvas || document.hidden)
      throw new Error(`Survival interrupted: ${JSON.stringify(snapshot())}`)
    const now = performance.now()
    if (now - previous > 50) {
      const { clock, hp, kills } = snapshot()
      stalls.push({
        atMs: Math.round(previous - clicked),
        frameMs: Math.round(now - previous),
        phase: picking ? 'upgrade' : previous - clicked < warmupMs ? 'opening' : 'active',
        clock,
        hp,
        kills,
      })
    }
    return now
  }

  const elapsed = []
  const drawCalls = []
  const submittedTriangles = []
  const clicked = performance.now()
  document.getElementById('play').click()
  const first = await frame(clicked)
  let now = first
  while (now - first < warmupMs) now = await frame(now)
  const start = now
  const before = snapshot()
  while (now - start < sampleMs) {
    if (draws) window.takeDraws()
    const previous = now
    now = await frame(previous)
    elapsed.push(now - previous)
    if (draws) {
      const { calls, triangles } = window.takeDraws()
      drawCalls.push(calls)
      submittedTriangles.push(triangles)
    }
  }
  return {
    renderer,
    buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    firstFrameMs: Math.round(first - clicked),
    warmupMs: Math.round(start - first),
    before,
    after: snapshot(),
    stalls,
    upgrades,
    elapsed,
    drawCalls,
    submittedTriangles,
  }
}

const url = target(positionals[0])
if (values.lite) url.hash = 'lite'
const { browser, page } = await backgroundPage({ viewport: { width, height } })
try {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const launched = performance.now()
  await openGame(page, url.href)
  assert.equal(page.url(), url.href)
  const loadMs = Math.round(performance.now() - launched)
  await page.locator('#play:enabled').waitFor({ timeout: 120000 })
  const menuMs = Math.round(performance.now() - launched)
  assert.equal(await page.locator('#play').textContent(), 'Start run', errors.join('\n'))
  if (values.draws) await page.evaluate(watchDraws)
  const timeout = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Opening sample timed out')), 60000).unref()
  })
  const { elapsed, drawCalls, submittedTriangles, ...run } = await Promise.race([
    page.evaluate(opening, { draws: !!values.draws, warmupMs: 3000, sampleMs: 15000 }),
    timeout,
  ])
  assert.deepEqual(errors, [])
  assert.notEqual(run.before.clock, run.after.clock, 'Survival clock stalled')
  if (values.draws) assert.ok(submittedTriangles.some(Boolean), 'No WebGL triangles recorded')
  const duration = elapsed.reduce((a, b) => a + b, 0)
  console.log(
    JSON.stringify({
      scenario: 'survival-stationary',
      build: positionals[0] ?? 'outputs/browser-demo/House-Lights.html',
      viewport: values.size,
      lite: !!values.lite,
      browser: browser.version(),
      loadMs,
      menuMs,
      ...run,
      sampleMs: Math.round(duration),
      frames: elapsed.length,
      fps: Math.round((elapsed.length * 100000) / duration) / 100,
      frameMs: distribution(elapsed),
      stallsOver50Ms: elapsed.filter((ms) => ms > 50).length,
      drawCalls: values.draws ? distribution(drawCalls) : null,
      submittedTriangles: values.draws ? distribution(submittedTriangles) : null,
    }),
  )
} finally {
  await browser.close()
}
