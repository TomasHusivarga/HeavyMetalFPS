import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const baseline = process.argv.includes('--baseline')
const fixture = process.env.DUEL_FIXTURE === '1'
const folder = baseline ? 'duel-baseline' : fixture ? 'disposable/duel-fixture' : 'browser-demo'
const url = pathToFileURL(resolve('outputs', folder, 'Pit-Razor.html')).href
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--disable-gpu'],
})
try {
  const page = await browser.newPage({ offline: true })
  const failures = []
  page.on('pageerror', (err) => failures.push(err.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) failures.push(req.url())
  })
  await page.addInitScript(() => {
    let seed = 127
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    let now = 0,
      callback
    performance.now = () => now
    window.requestAnimationFrame = (fn) => {
      callback = fn
      return 1
    }
    const text = []
    const print = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      text.push(String(args[0]))
      return print.apply(this, args)
    }
    const sounds = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      sounds.push([this.currentTime, this.volume, this.playbackRate])
      return play.call(this)
    }
    window.readyToStep = () => Boolean(callback)
    window.step = (frames) => {
      for (let i = 0; i < frames; i++) {
        text.length = 0
        now += 1000 / 60
        callback(now)
      }
      return {
        text: [...text],
        sounds: sounds.splice(0),
        frame: document.querySelector('canvas').toDataURL(),
      }
    }
  })
  await page.goto(url)
  await page.waitForFunction(() => window.readyToStep(), null, { polling: 25, timeout: 10000 })
  const results = {}
  async function check(label, frames, ...expected) {
    const { text, frame, sounds } = await page.evaluate((n) => window.step(n), frames)
    for (const value of expected)
      assert.ok(text.includes(value), `${label} ${JSON.stringify(text)}`)
    results[label] = { text, sounds, canvas: createHash('sha256').update(frame).digest('hex') }
  }
  const press = (key) => page.keyboard.press(key)
  await check('ready', 1, 'PIT RAZOR')
  await press('Enter')
  await check('approach', 48, '100', '2 / 2')
  await page.keyboard.down('Space')
  await check('first shot', 1, '1 / 2')
  await page.keyboard.up('Space')
  await check('stagger', 29, '1 / 2')
  await page.mouse.click(640, 350)
  await check('kill', 2, '0 / 2')
  await check('victory', 60, 'RAZOR DOWN')
  await press('Enter')
  await check('retaliation', 160, '75')
  await press('Escape')
  await check('pause', 1, 'PAUSED')
  await check('frozen', 20, 'PAUSED')
  assert.deepEqual(results.pause.text, results.frozen.text)
  await press('KeyM')
  await check('mute', 1, 'M   SOUND OFF')
  await press('Enter')
  await check('resume', 1, '75')
  await check('defeat', 265, 'YOU DIED')
  await press('Enter')
  await check('reset', 1, '100', '2 / 2')
  assert.deepEqual(failures, [])
  if (fixture) assert.equal(results['first shot'].sounds.length, 0)
  const path = '.runtime/duel-check/browser.json'
  if (baseline && !process.argv.includes('--compare')) {
    mkdirSync('.runtime/duel-check', { recursive: true })
    writeFileSync(path, JSON.stringify(results, null, 2))
  }
  if (process.argv.includes('--compare'))
    assert.deepEqual(results, JSON.parse(readFileSync(path, 'utf8')))
  console.log(browser.version(), Object.keys(results).length, 'offline duel checkpoints passed')
} finally {
  await browser.close()
  if (fixture && !baseline) rmSync(resolve('outputs', folder, '.keep'), { force: true })
}
