import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { bombard, hazards } from '../scripts/model-review/survival/hazards.ts'
import { readout } from '../scripts/model-review/survival/readout.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { shoot, support } from '../scripts/model-review/survival/weapons.ts'

const silent = () => {}

for (const weapon of ['jaw', 'shotgun']) {
  test(`${weapon} shows the near kill even when the last target survives`, () => {
    const g = newGame(weapon, createRun())
    Object.assign(g, { player: { x: 13, z: -16 }, yaw: 0, pitch: 0, y: 1.5 })
    g.run.rank.slugs = 1
    const near = g.foes.find((f) => f.kind === 'snare')
    const heavy = g.foes.find((f) => f.kind === 'kiln')
    Object.assign(near, { live: true, x: 13, z: -19, hp: 25 })
    Object.assign(heavy, { live: true, x: 13, z: -22, hp: 900 })
    shoot(g, false, silent)
    assert.equal(near.hp, 0)
    assert.ok(heavy.hp > 0 && heavy.hp < 900)
    assert.equal(g.run.manual, 1)
    assert.ok(g.hit > 0 && g.kill)

    const hp = heavy.hp
    shoot(g, false, silent)
    assert.ok(heavy.hp > 0 && heavy.hp < hp)
    assert.ok(g.hit > 0 && !g.kill)
    heavy.hp = 1
    g.run.cooldown.driver = 0
    support(g, 1 / 120, silent)
    assert.equal(heavy.hp, 0)
    assert.equal(g.run.manual, 1)
    assert.equal(g.kill, false)
  })
}

test('a centered mortar clears the previous bearing but still hurts', (t) => {
  const element = () => ({
    style: { setProperty: silent },
    classList: { toggle: silent },
    appendChild: (node) => node,
    querySelector: (id) => (id === '#run-bearing' ? bearing : element()),
  })
  const bearing = element()
  globalThis.document = { getElementById: element, createElement: element }
  t.after(() => {
    delete globalThis.document
  })
  const update = readout()
  const g = newGame('jaw', createRun())
  const shooter = g.foes.find((f) => f.kind === 'kiln')
  shooter.mark = { ...g.player }
  bombard(g, shooter, silent)
  const [offset, centered] = g.run.dangers
  offset.x += 1
  Object.assign(centered, g.player, { life: offset.life + 0.5 })
  g.yaw = 0
  hazards(g, offset.life, silent)
  update(g)
  assert.equal(bearing.hidden, false)
  assert.match(bearing.style.transform, /rotate\(1\.5707963267948966rad\)/)
  g.yaw = Math.PI / 2
  update(g)
  assert.match(bearing.style.transform, /rotate\(0rad\)/)

  const hp = g.hp
  g.hurt -= 0.5
  g.run.warning -= 0.5
  hazards(g, 0.5, silent)
  assert.equal(g.hp, hp - centered.damage)
  assert.ok(g.hurt > 0.5)
  update(g)
  assert.equal(bearing.hidden, true)
  g.yaw = Math.PI
  update(g)
  assert.equal(bearing.hidden, true)
})
