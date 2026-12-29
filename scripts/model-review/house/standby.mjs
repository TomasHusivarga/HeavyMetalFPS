import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { backgroundPage, openGame } from '../../../tests/background-page.mjs'

const outputs = resolve(import.meta.dirname, '../../../outputs')
const { browser, page } = await backgroundPage({
  viewport: { width: 1600, height: 900 },
  reducedMotion: 'reduce',
})
try {
  const title = pathToFileURL(resolve(outputs, 'browser-demo/House-Lights.html'))
  await openGame(page, title.href)
  const play = page.locator('#play:enabled')
  await play.waitFor({ timeout: 120000 })
  assert.equal(await play.textContent(), 'Start run')
  await page.addStyleTag({ content: '#veil{display:none!important}' })
  const session = await page.context().newCDPSession(page)
  async function capture(name, quality) {
    const { data } = await session.send('Page.captureScreenshot', { format: 'webp', quality })
    const image = Buffer.from(data, 'base64')
    writeFileSync(resolve(outputs, 'roadie', name), image)
    console.log(name, image.length, 'bytes')
  }
  await capture('standby.webp', 80)
  await page.setViewportSize({ width: 2400, height: 675 })
  await page.waitForFunction(() => document.querySelector('canvas').width === 2400)
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  await capture('standby-wide.webp', 71)
} finally {
  await browser.close()
}
