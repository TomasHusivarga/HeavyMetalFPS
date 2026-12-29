import assert from 'node:assert/strict'
import { test } from 'node:test'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'

const silent = () => {}

function standing(weapon, x, z, yaw = Math.PI) {
  const g = newGame(weapon, createRun())
  g.player = { x, z }
  g.y += terrain(g.player)
  g.yaw = yaw
  g.pitch = -0.0607134
  assert.ok(g.run.field.open(g.player, suit.radius))
  return g
}

function snare(g, x, z) {
  const f = g.foes.find((foe) => foe.kind === 'snare' && !foe.live)
  Object.assign(f, { live: true, x, z, hp: cast.snare.health })
  assert.ok(g.run.field.open(f, cast.snare.r))
  return f
}

for (const [weapon, start, hiddenX, damage] of [
  ['shotgun', -49.06, -47.43, 28],
  ['jaw', -49.01, -48.36, 69],
]) {
  test(`${weapon} leaves a Snare behind the chapel untouched and hits the next target at full power`, () => {
    const g = standing(weapon, start, -113.5)
    const hidden = snare(g, hiddenX, -94.15)
    const exposed = snare(g, start, -90)
    for (const offset of [-cast.snare.r, 0, cast.snare.r]) {
      const p = { x: hidden.x + offset, z: hidden.z }
      assert.ok(!g.run.field.sight(g.player, p, 0, g.y, Math.tan(g.pitch)))
    }
    shoot(g, false, silent)
    assert.equal(hidden.hp, cast.snare.health)
    assert.equal(exposed.hp, cast.snare.health - damage)
  })
}

test('A bash passing the chapel corner cannot reach through the wall', () => {
  const g = standing('jaw', -49.6, -96.5, Math.PI - 0.34)
  const hidden = snare(g, -47.7, -94.35)
  shoot(g, true, silent)
  assert.equal(hidden.hp, cast.snare.health)
})

test('A visible shoulder can take pellets even when the chapel hides the center', () => {
  const g = standing('shotgun', -49.35, -113.5)
  const f = snare(g, -48.6, -94.15)
  assert.ok(!g.run.field.sight(g.player, f))
  shoot(g, false, silent)
  assert.equal(f.hp, cast.snare.health - 28)
})

test('A grazing shot reaches over the stage crate only at the higher angle', () => {
  const g = standing('jaw', 9.34, 1)
  const f = snare(g, 9.99, 8)
  g.pitch = Math.atan((1.36 - g.y) / 7)
  shoot(g, false, silent)
  assert.equal(f.hp, cast.snare.health)
  g.pitch = Math.atan((1.6 - g.y) / 7)
  shoot(g, false, silent)
  assert.equal(f.hp, cast.snare.health - 69)
})
