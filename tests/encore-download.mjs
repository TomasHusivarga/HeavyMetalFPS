import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { backgroundPage, openGame } from './background-page.mjs'
import { archiveReader } from './encore-archive.mjs'

const read = archiveReader()
const requests = []
const faults = []
const base = '/HeavyMetalFPS/'
const server = createServer((request, response) => {
  const name = new URL(request.url, 'http://127.0.0.1').pathname
  const path = name.slice(base.length) || 'index.html'
  const item = name.startsWith(base) && request.method === 'GET' && read(path)
  if (!item) {
    response.writeHead(404).end()
    return
  }
  requests.push({ path, bytes: item.body.length })
  response.writeHead(200, {
    'Content-Type': item.contentType,
    'Content-Length': item.body.length,
    'Cache-Control': 'max-age=600',
  })
  response.end(item.body)
})

const { browser, page } = await backgroundPage({ viewport: { width: 1280, height: 720 } })
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const root = 'http://127.0.0.1:' + server.address().port + base
  page.on('pageerror', (e) => faults.push(e.message))
  await openGame(page, root)
  const play = page.locator('#play:enabled')
  await play.waitFor({ timeout: 60000 })
  assert.equal(await play.textContent(), 'Start run')
  const textures = () =>
    requests.filter(({ path }) => path.endsWith('.jpg')).map(({ path }) => path)
  const skins = textures()
  const bytes = requests.reduce((sum, item) => sum + item.bytes, 0)
  console.log({
    requests: requests.length,
    bytes,
    images: skins.length,
    unique: new Set(skins).size,
  })
  assert.equal(new Set(skins).size, 12)
  assert.equal(skins.length, 12, 'Repeated cold texture download')
  assert.equal(requests.filter(({ path }) => path === 'stage/cannon.glb').length, 1)
  await page.locator('#armory').click()
  for (const id of ['snare', 'jaw-heavy', 'kiln', 'reliquary', 'razorwire', 'press']) {
    await page.locator('[data-model="' + id + '"]').click()
    await page.locator('#locker[data-ready="' + id + '"]').waitFor({ timeout: 30000 })
  }
  await page.keyboard.press('Escape')
  await play.click()
  await page.locator('#run-hud').waitFor()
  assert.deepEqual(textures(), skins, 'The Armory and run should reuse the Survival skins')
  assert.deepEqual(faults, [])
} finally {
  await browser.close()
  server.close()
  server.closeAllConnections()
}
