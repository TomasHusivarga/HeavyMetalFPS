import assert from 'node:assert/strict'
import { test } from 'node:test'
import { instruments } from '../scripts/model-review/house/hud.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { readout } from '../scripts/model-review/survival/readout.ts'
import { collect, drop } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { applyBindings, defaultBindings } from '../scripts/model-review/tour/bindings.ts'

const silent = () => {}

function hud(t) {
  const nodes = new Map()
  const element = () => ({
    style: { setProperty: silent },
    classList: { toggle: silent },
    appendChild: (node) => node,
    querySelector: (id) => find(id.slice(1)),
  })
  function find(id) {
    if (!nodes.has(id)) nodes.set(id, element())
    return nodes.get(id)
  }
  globalThis.document = { getElementById: find, createElement: element }
  applyBindings({ ...defaultBindings(), jaw: 'KeyJ', shotgun: 'KeyH', bash: 'KeyB', use: 'KeyU' })
  t.after(() => {
    delete globalThis.document
    applyBindings(defaultBindings())
  })
  const update = instruments()
  return (g) => {
    update(g)
    return find('cue').textContent.replace(/\s+/g, ' ')
  }
}

test('only an uncollected first crystal calls out the XP pickup', (t) => {
  hud(t)
  const g = newGame('jaw', createRun())
  const update = readout()
  const cue = document.getElementById('run-collect')
  cue.hidden = true
  const visible = () => {
    update(g)
    return !cue.hidden
  }
  const p = { x: 0, z: 15 }
  drop(g.run, p, 'med', 15)
  collect(g, false, 1, silent)
  assert.equal(visible(), false)
  drop(g.run, p, 'xp', 2)
  collect(g, false, 0.1, silent)
  assert.equal(visible(), false)
  collect(g, false, 1, silent)
  assert.equal(visible(), true)
  g.player = { ...p }
  collect(g, false, 0.01, silent)
  assert.equal(g.run.xp, 2)
  assert.equal(visible(), false)
  drop(g.run, { x: 0, z: 27 }, 'xp', 3)
  collect(g, false, 1, silent)
  assert.equal(visible(), false)
})

for (const [weapon, swap] of [
  ['jaw', 'H / Shotgun'],
  ['shotgun', 'J / Jawbreaker'],
]) {
  test(`dry ${weapon} suggests the usable spare before Bash`, (t) => {
    const cue = hud(t)
    const g = newGame(weapon, createRun())
    assert.equal(cue(g), '')
    g.loaded = 0
    assert.equal(cue(g), '')
    g.reserve = 0
    g.spare.reserve = 0
    assert.equal(cue(g), swap)
    g.spare.loaded = 0
    g.spare.reserve = 1
    assert.equal(cue(g), swap)
    g.reload = 0.1
    assert.equal(cue(g), 'Reloading')
    g.reload = 0
    g.spare.reserve = 0
    assert.equal(cue(g), 'B / Bash')
    g.exit = 0.1
    assert.equal(cue(g), '')
  })
}

test('one tap starts the amp and returning to the ring resumes its progress', (t) => {
  const cue = hud(t)
  const g = newGame('jaw', createRun())
  const amp = g.run.amps[0]
  g.run.field.breach(0)
  g.player = { x: amp.x, z: amp.z }
  g.loaded = g.reserve = 0
  assert.equal(cue(g), '[ U ] Crank the amp')
  collect(g, true, 0.25, silent)
  assert.equal(cue(g), 'Stay in the ring / 2%')
  collect(g, false, 4, silent)
  assert.equal(cue(g), 'Stay in the ring / 42%')
  g.player.x = amp.x + 8.1
  collect(g, false, 1, silent)
  assert.equal(cue(g), 'H / Shotgun')
  g.player.x = amp.x
  assert.equal(cue(g), 'Stay in the ring / 42%')
  collect(g, false, 5.75, silent)
  assert.equal(amp.done, true)
  assert.equal(cue(g), 'H / Shotgun')
})
