import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { backgroundPage, openGame } from './background-page.mjs'
import { archiveRoot, serveArchive } from './encore-archive.mjs'

const root = 'outputs/qa/encore/startup'
mkdirSync(root, { recursive: true })
const { browser, page } = await backgroundPage({ viewport: { width: 1280, height: 720 } })
const snap = (name) => page.screenshot({ path: root + '/' + name + '.jpg', quality: 94 })
const button = page.locator('#play')
const errors = []
const events = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (req) => events.push(new URL(req.url()).pathname))
const interrupted = new Set(['game.js', 'stage/roadie.glb', 'stage/shot.wav'])
const audio = /\/stage\/[^/]+\.(mp3|wav)$/
const { promise: held, resolve: release } = Promise.withResolvers()
let waiting = 0
try {
  await serveArchive(page, (path) => interrupted.delete(path))
  await page.route(
    (url) => audio.test(url.pathname),
    async (route) => {
      waiting++
      await held
      waiting--
      await route.fallback()
    },
  )
  await openGame(page, archiveRoot)
  const trim = await page.evaluate(async () => {
    const url = (id) =>
      getComputedStyle(document.getElementById(id)).backgroundImage.match(/url\("([^"]+)"\)/)?.[1]
    const src = url('draft')
    if (!src || src !== url('setup')) throw new Error('Missing shared panel finish')
    const img = new Image()
    img.src = src
    await img.decode()
    const bytes = await (await fetch(src)).arrayBuffer()
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    return { length: src.length, digest: Array.from(digest) }
  })
  assert.deepEqual(
    trim.digest,
    Array.from(createHash('sha256').update(readFileSync('outputs/roadie/trim.webp')).digest()),
  )
  assert.ok(
    trim.length < 256,
    'Recalculating dialog style should only copy a short texture reference, saw ' + trim.length,
  )
  const retry = page.getByRole('button', { name: 'Retry', exact: true })
  await retry.waitFor({ timeout: 30000 })
  assert.equal(await page.locator('#load-status').textContent(), 'Download interrupted')
  assert.ok(await page.locator('#options').isDisabled())
  const standby = page.locator('#standby')
  assert.ok(await standby.isVisible(), 'Show the Roadie before the game script is available')
  await standby.evaluate((image) => image.decode())
  assert.deepEqual(
    await standby.evaluate((image) => [
      image.naturalWidth,
      image.naturalHeight,
      image.clientWidth,
      image.clientHeight,
    ]),
    [1600, 900, 1280, 720],
  )
  await snap('retry-script')
  await page.setViewportSize({ width: 1920, height: 540 })
  await page.waitForFunction(
    () => {
      const img = document.getElementById('standby')
      return img.naturalWidth / img.naturalHeight >= img.width / img.height
    },
    null,
    { timeout: 3000 },
  )
  await snap('wide')
  await page.setViewportSize({ width: 1280, height: 720 })
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), retry.click()])
  await retry.waitFor({ timeout: 45000 })
  assert.deepEqual([...interrupted], ['stage/shot.wav'])
  assert.ok(
    await page
      .locator('#story')
      .textContent()
      .then((s) => s.includes('failed to load')),
  )
  await snap('retry-model')
  assert.ok(await page.locator('#hud').isHidden())
  const pending = events.filter((path) => audio.test(path))
  assert.ok(pending.some((path) => path.endsWith('/shot.wav')))
  assert.equal(waiting, pending.length)
  await Promise.all([
    page.waitForRequest((req) => new URL(req.url()).pathname.endsWith('/stage/roadie.glb')),
    retry.click(),
  ])
  await page.locator('#loading').waitFor()
  assert.ok(await page.locator('#hud').evaluate((hud) => hud.inert && hud.hidden))
  await snap('loading')
  assert.deepEqual(
    events.filter((path) => audio.test(path)),
    pending,
    'Reuse pending sounds',
  )
  assert.equal(waiting, pending.length)
  const loadout = page.locator('#loadout')
  assert.ok(await loadout.isEnabled(), 'Pick a starting rig while the first stage loads')
  await loadout.click()
  await page.locator('[data-option="coil"]').click()
  await page.locator('[data-option="road"]').click()
  await page.locator('#back').click()
  assert.ok(await button.isDisabled())
  assert.ok(await page.locator('#loading').isVisible())
  assert.ok(await standby.isVisible())
  await snap('early-rig')
  release()
  await retry.waitFor({ timeout: 45000 })
  assert.equal(interrupted.size, 0)
  await retry.click()
  await page.locator('#play:enabled').waitFor({ timeout: 120000 })
  assert.equal(await button.textContent(), 'Start run')
  assert.match(await loadout.textContent(), /Live Wire/)
  assert.equal(
    await page.locator('#setup [data-option="road"]').getAttribute('aria-pressed'),
    'true',
  )
  assert.ok(await page.locator('#hud').isHidden())
  for (const path of pending) {
    const count = events.filter((request) => request === path).length
    assert.equal(count, path.endsWith('/shot.wav') ? 2 : 1, path)
  }
  assert.ok(!events.some((p) => p.endsWith('crowd.png')), 'Skip the House Lights apparition')
  assert.ok(await page.locator('#loading').isHidden())
  assert.ok(await standby.isHidden(), 'Reveal the real scene as soon as it is ready')
  await snap('ready')
  assert.ok(await page.locator('#options').isEnabled())
  await button.click()
  await page.locator('#run-hud').waitFor()
  assert.ok(await standby.isHidden())
  await page.locator('#run-rigs > div:visible').getByText('Live Wire').waitFor({ timeout: 2000 })
  assert.ok(await page.locator('#hud').evaluate((hud) => !hud.inert && !hud.hidden))
  assert.equal(await page.locator('#damage').evaluate((el) => getComputedStyle(el).opacity), '0')
  await page.waitForFunction(() => document.getElementById('run-clock').textContent === '7:59')
  await snap('started')
  assert.deepEqual(errors, [])
  console.log('Recovered from interrupted engine, Roadie and sound downloads, then entered combat.')
} finally {
  release()
  await browser.close()
}
