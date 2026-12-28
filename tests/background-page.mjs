import { fileURLToPath } from 'node:url'

process.env.PLAYWRIGHT_BROWSERS_PATH = fileURLToPath(
  new URL('../.runtime/playwright', import.meta.url),
)
const { chromium } = await import('playwright-core')

function virtualPointerLock() {
  let target = null
  function change(next) {
    if (target === next) return
    target = next
    document.dispatchEvent(new Event('pointerlockchange'))
  }
  Object.defineProperty(Element.prototype, 'requestPointerLock', {
    configurable: false,
    writable: false,
    value: async function () {
      change(this)
    },
  })
  Object.defineProperty(Document.prototype, 'exitPointerLock', {
    configurable: false,
    writable: false,
    value: () => change(null),
  })
  Object.defineProperty(document, 'pointerLockElement', { get: () => target })
}

export async function openGame(page, url) {
  await page.goto(url, { timeout: 120000 })
  const protectedInput = await page.evaluate(
    () =>
      Object.hasOwn(document, 'pointerLockElement') &&
      Object.getOwnPropertyDescriptor(Document.prototype, 'pointerLockElement').get.call(
        document,
      ) === null,
  )
  if (!protectedInput) throw new Error('Virtual pointer lock missing. Stopping before input.')
}

export async function backgroundPage(options = {}) {
  const renderer =
    process.env.GAME_SOFTWARE_WEBGL === '1'
      ? ['--use-gl=angle', '--use-angle=swiftshader']
      : ['--enable-gpu']
  const browser = await chromium.launch({ headless: true, args: ['--mute-audio', ...renderer] })
  try {
    const context = await browser.newContext(options)
    await context.addInitScript(virtualPointerLock)
    const page = await context.newPage()
    return { browser, page }
  } catch (error) {
    await browser.close()
    throw error
  }
}
