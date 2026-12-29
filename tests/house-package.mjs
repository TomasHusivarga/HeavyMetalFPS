import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { backgroundPage, openGame } from './background-page.mjs'

const live = process.argv.find((s) => s.startsWith('https://'))
const catalog = JSON.parse(readFileSync('scripts/model-review/tour/catalog.json', 'utf8'))
const assets = new Set(
  Object.entries(catalog).map(([id, spec]) => 'media/' + id + (spec.kind ? '.mp3' : '.glb')),
)
const origin = new URL(live ?? 'https://offline.invalid/HeavyMetalFPS/')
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
  if (!live) {
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      const path = url.pathname.slice(origin.pathname.length) || 'index.html'
      if (
        url.origin !== origin.origin ||
        !url.pathname.startsWith(origin.pathname) ||
        (!['index.html', 'House-Lights.html', 'Pit-Razor.glb'].includes(path) && !assets.has(path))
      )
        return route.abort()
      const body = execFileSync(
        'python',
        [
          '-B',
          '-c',
          "import sys, zipfile; sys.stdout.buffer.write(zipfile.ZipFile('outputs/showcase.zip').read(sys.argv[1]))",
          path,
        ],
        { maxBuffer: 96 * 1024 * 1024, windowsHide: true },
      )
      return route.fulfill({
        body,
        contentType: path.endsWith('html')
          ? 'text/html; charset=utf-8'
          : path.endsWith('.mp3')
            ? 'audio/mpeg'
            : 'model/gltf-binary',
      })
    })
  }
  await openGame(page, entry.href)
  const ready = () => page.locator('#play:enabled').waitFor({ timeout: 120000 })
  await ready()
  assert.equal(
    await page.locator('#play').textContent(),
    'Enter the pit',
    await page.locator('#story').textContent(),
  )
  assert.equal(page.url(), `${origin.origin + origin.pathname + entry.search}#lite`)
  assert.equal(await page.locator('#models').getAttribute('href'), 'Dakka-Showcase.html')
  await page.locator('#tracks').click()
  await ready()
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
  const model = requests.filter((u) => u.includes('Pit-Razor.glb'))
  assert.equal(model.length, 1, 'Preloading the shared model must not trigger a second download')
  assert.match(model[0], /Pit-Razor\.glb\?v=[0-9a-f]{12}$/)
  assert.deepEqual(errors, [])
  console.log(page.url(), model[0])
} finally {
  await browser.close()
}
