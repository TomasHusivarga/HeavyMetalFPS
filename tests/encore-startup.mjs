import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { archiveRoot, serveArchive } from './encore-archive.mjs'
import { backgroundPage, openGame } from './background-page.mjs'

const root = 'outputs/qa/encore/startup'
mkdirSync(root, { recursive: true })
const { browser, page } = await backgroundPage({ viewport: { width: 1280, height: 720 } })
const snap = (name) => page.screenshot({ path: root + '/' + name + '.jpg', quality: 94 })
const button = page.locator('#play')
const errors = []
const events = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (req) => events.push(new URL(req.url()).pathname))
const interrupted = new Set(['game.js', 'stage/roadie.glb'])
try {
  await serveArchive(page, (path) => interrupted.delete(path))
  await openGame(page, archiveRoot)
  const retry = page.getByRole('button', { name: 'Retry', exact: true })
  await retry.waitFor({ timeout: 30000 })
  assert.equal(await page.locator('#load-status').textContent(), 'Download interrupted')
  assert.ok(await page.locator('#options').isDisabled())
  await snap('retry-script')
  await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), retry.click()])
  await retry.waitFor({ timeout: 45000 })
  assert.equal(interrupted.size, 0)
  assert.ok(
    await page
      .locator('#story')
      .textContent()
      .then((s) => s.includes('failed to load')),
  )
  await snap('retry-model')
  await retry.click()
  await page.locator('#loading').waitFor()
  await snap('loading')
  await page.locator('#play:enabled').waitFor({ timeout: 120000 })
  assert.equal(await button.textContent(), 'Start run')
  assert.ok(!events.some((p) => p.endsWith('crowd.png')), 'Skip the House Lights apparition')
  assert.ok(await page.locator('#loading').isHidden())
  assert.ok(await page.locator('#options').isEnabled())
  await button.click()
  await page.locator('#run-hud').waitFor()
  await page.waitForFunction(() => document.getElementById('run-clock').textContent === '7:59')
  await snap('started')
  assert.deepEqual(errors, [])
  console.log('Recovered from interrupted engine and Roadie downloads, then entered combat.')
} finally {
  await browser.close()
}
