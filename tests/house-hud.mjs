import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { backgroundPage, openGame } from './background-page.mjs'

const source = readFileSync('outputs/browser-demo/House-Lights.html', 'utf8')
const assets = source.indexOf('<script id="assets">')
assert.ok(assets > 0, 'Expected the asset section after the HUD')
const html = source.slice(0, assets)
const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review/house'),
    contents: `
    import { instruments } from './hud'
    import {newGame} from './rules'
    import {suit} from './roadie-motion'
    const display = instruments()
    window.readout = (mode) => {
      const g = newGame(mode === 'double'?'shotgun':'jaw')
      if(mode==='loading'){
        g.loaded=1
        g.reload=.74
      }
      if(mode==='spent') {
       g.loaded=0
       g.hp=12
       g.hit=.19
       g.motion.recharge=suit.recharge/2
      }
      if(mode==='cache'){
       g.loaded=5
       g.reserve=76
       g.hp=150
       g.power=true
       g.hit=.19
       g.kill=true
      }
      if(mode==='double'){
        g.loaded=1
        g.reserve=16
        g.power=true
        for(const f of g.foes) f.hp=0
      }
      if(mode==='exit')g.exit=.34
      display(g)
    }`,
  },
  bundle: true,
  minify: true,
  write: false,
})
const { browser, page } = await backgroundPage({ reducedMotion: 'reduce' })
try {
  await openGame(page, `data:text/html;base64,${Buffer.from(html).toString('base64')}`)
  await page.addScriptTag({ content: program.outputFiles[0].text })
  const check = await page.evaluate(async () => {
    await document.fonts.ready
    return Array.from(document.fonts).find((f) => f.family === 'StageIron')?.status
  })
  assert.equal(check, 'loaded')
  const defects = []
  for (const [width, height] of [
    [640, 360],
    [800, 450],
    [960, 720],
    [1280, 720],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    const result = await page.evaluate(() => {
      const node = (id) => document.querySelector(id)
      const rect = (id) => node(id).getBoundingClientRect()
      const hud = node('#hud'),
        veil = node('#veil')
      const defects = []
      function check(a, b) {
        const x = rect(a),
          y = rect(b)
        const overlapX = Math.min(x.right, y.right) - Math.max(x.left, y.left)
        const overlapY = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top)
        if (overlapX > 0.5 && overlapY > 1) defects.push(`${a} overlaps ${b}`)
      }
      function checkReload(mode) {
        const cue = node('#cue')
        if (mode !== 'loading') {
          if (cue.classList.contains('cycling')) defects.push('Reload meter is still running')
          return
        }
        const label = rect('#cue')
        const ammo = rect('#current')
        if (label.bottom > ammo.top || label.right < ammo.left || label.left > ammo.right)
          defects.push('Reload covers the action or misses the ammunition readout')
        if (cue.style.getPropertyValue('--cycle') !== '0.5')
          defects.push('Reload timing does not match the mechanical halfway point')
      }
      hud.hidden = true
      veil.hidden = false
      check('#models', 'footer')
      check('#actions', 'footer')
      if (rect('footer').bottom > innerHeight + 1) defects.push('controls outside window')
      if (rect('h1').top < 0) defects.push('clipped title')
      veil.hidden = true
      hud.hidden = false
      const states = {}
      for (const mode of ['new', 'spent', 'cache', 'double', 'loading', 'exit', 'restart']) {
        window.readout(mode)
        check('#charge', '#drive')
        check('#hp', '#life b')
        check('#count', '#rounds')
        check('#current', '#count')
        check('#vitals', '#hp')
        check('#charge', '#hp')
        checkReload(mode)
        const sight = rect('#reticle')
        if (
          Math.abs(sight.left + sight.width / 2 - innerWidth / 2) > 1 ||
          Math.abs(sight.top + sight.height / 2 - innerHeight / 2) > 1
        )
          defects.push('aim off center')
        const read = (id) => node(id).textContent
        const visible = (id) => node(id).getBoundingClientRect().width > 0
        states[mode] = [
          read('#hp'),
          read('#count'),
          read('#reserve'),
          document.querySelectorAll('#rounds i.loaded:not([hidden])').length,
          document.querySelectorAll('#rounds i:not([hidden])').length,
          node('#drive').style.getPropertyValue('--empty'),
          node('#marker').style.opacity === '0' ? 'off' : visible('.kill') ? 'kill' : 'hit',
          node('#job').hidden ? '' : read('#job'),
        ]
      }
      return { states, failures: [...new Set(defects)] }
    })
    const { states: s, failures } = result
    const goal = 'Restore power at the breaker'
    assert.deepEqual(s.new, ['100', '6', '/ 24', 6, 6, '0%', 'off', goal])
    assert.deepEqual(s.spent, ['12', '0', '/ 24', 0, 6, '50%', 'hit', goal])
    assert.deepEqual(s.cache, [
      '150',
      '5',
      '/ 76',
      5,
      6,
      '0%',
      'kill',
      'Kill the stage guard  /  4',
    ])
    assert.deepEqual(s.double, ['100', '1', '/ 16', 1, 2, '0%', 'off', 'Ride the stage lift'])
    assert.equal(s.exit.at(-1), '')
    assert.deepEqual(s.restart, s.new)
    if (failures.length) defects.push([width, height, failures])
  }
  assert.deepEqual(defects, [])
  console.log('HUD state, reticle and layout passed at six viewport sizes')
} finally {
  await browser.close()
}
