import assert from 'node:assert/strict'
import { backgroundPage, openGame } from './background-page.mjs'

const { browser, page } = await backgroundPage()
try {
  const fixture =
    'data:text/html,<canvas></canvas><script>window.guarded=Object.hasOwn(document,"pointerLockElement")</script>'
  await openGame(page, fixture)
  assert.ok(
    await page.evaluate(() => window.guarded),
    'Page scripts can see the native pointer lock API',
  )
  const events = await page.evaluate(async () => {
    const read = Object.getOwnPropertyDescriptor(Document.prototype, 'pointerLockElement').get
    const changes = []
    document.onpointerlockchange = () =>
      changes.push([document.pointerLockElement?.tagName ?? null, read.call(document) === null])
    const canvas = document.querySelector('canvas')
    await canvas.requestPointerLock()
    document.exitPointerLock()
    await canvas.requestPointerLock()
    return changes
  })
  assert.deepEqual(events, [
    ['CANVAS', true],
    [null, true],
    ['CANVAS', true],
  ])
  await page.reload()
  assert.ok(await page.evaluate(() => window.guarded && document.pointerLockElement === null))
  console.log(
    'Windowless test page passed capture, release, recapture and navigation with no native lock',
  )
} finally {
  await browser.close()
}
