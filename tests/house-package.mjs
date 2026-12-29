import assert from 'node:assert/strict'
import { archiveRoot, catalog, serveArchive } from './encore-archive.mjs'
import { backgroundPage, openGame } from './background-page.mjs'

const live = process.argv.find((s) => s.startsWith('https://'))
const origin = new URL(live ?? archiveRoot)
const entry = new URL('House-Lights.html', origin)
entry.search = origin.search || '?qa=package'
entry.hash = 'lite'
const { browser, page } = await backgroundPage({
  viewport: { width: 960, height: 540 },
  reducedMotion: 'reduce',
})
try {
  const requests = []
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => requests.push(req.url()))
  if (!live) await serveArchive(page)
  await openGame(page, entry.href)
  const ready = () => page.locator('#play:enabled').waitFor({ timeout: 120000 })
  await ready()
  assert.equal(
    await page.locator('#play').textContent(),
    'Enter the pit',
    await page.locator('#story').textContent(),
  )
  assert.equal(page.url(), `${origin.origin + origin.pathname + entry.search}#lite`)
  assert.ok(await page.locator('#loading').isHidden())
  assert.ok(
    !requests.some((u) => u.includes('/media/press.glb')),
    'House Lights should skip the horde',
  )
  assert.ok(requests.some((u) => /\/stage\/crowd\.png\?v=[0-9a-f]{12}$/.test(u)))
  assert.equal(requests.filter((u) => /\/game\.js\?v=[0-9a-f]{12}$/.test(u)).length, 1)
  assert.equal(await page.locator('#models').getAttribute('href'), 'Dakka-Showcase.html')
  await page.locator('#tracks').click()
  await page.locator('#loading').waitFor()
  await ready()
  assert.ok(await page.locator('#loading').isHidden())
  assert.equal(await page.locator('#play').textContent(), 'Start run', errors.join('\n'))
  await page.locator('#armory').click()
  for (const id of ['snare', 'press', 'roadie']) {
    await page.locator('[data-model="' + id + '"]').click()
    await page.locator('#locker[data-ready="' + id + '"]').waitFor({ timeout: 60000 })
  }
  assert.equal(
    await page.locator('#listen option').count(),
    Object.values(catalog).filter((spec) => spec.kind).length,
  )
  await page.keyboard.press('Escape')
  await page.locator('#play').click()
  await page.locator('#run-hud').waitFor()
  await page.keyboard.press('Tab')
  await page.locator('#close-chart').waitFor()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('h1').textContent(), 'Paused')
  for (const id of ['snare', 'jaw-heavy', 'reliquary', 'kiln', 'razorwire', 'press']) {
    const url = requests.find((path) => path.includes('/media/' + id + '.glb'))
    assert.match(url ?? '', /\.glb\?v=[0-9a-f]{12}$/)
  }
  assert.ok(!requests.some((u) => u.includes('Pit-Razor.glb')))
  const model = requests.filter((u) => u.includes('/stage/model.glb'))
  assert.equal(model.length, 1, 'Preloading the shared model must not trigger a second download')
  assert.match(model[0], /stage\/model\.glb\?v=[0-9a-f]{12}$/)
  assert.deepEqual(errors, [])
  console.log(page.url(), model[0])
} finally {
  await browser.close()
}
