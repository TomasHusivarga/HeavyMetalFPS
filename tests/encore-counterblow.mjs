import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'

function counter(distance, { x = 0, z = 27, yaw = 0, feet = 0, fire = false } = {}) {
  const g = newGame('jaw', createRun({ seed: 123, starter: 'driver', difficulty: 'loud' }))
  Object.assign(g, { player: { x, z }, pitch: 0, yaw, feet })
  const f = g.foes.find((actor) => actor.kind === 'razor')
  Object.assign(f, {
    live: true,
    hp: 100,
    x: x + Math.sin(yaw) * distance,
    z: z - Math.cos(yaw) * distance,
    angle: -yaw,
    attack: 'claw',
    charge: 0.005,
  })
  const hp = g.hp
  step(g, { ...neutral, melee: !fire, fire }, 1 / 120, () => {})
  return { razor: f.hp, damage: hp - g.hp }
}

for (const distance of [1.3, 1.32])
  test(`A standing bash interrupts the last claw tick at ${distance} m`, () => {
    assert.deepEqual(counter(distance), { razor: 38, damage: 0 })
  })

test('A close bash reaches downhill on the Cinder Works approach', () => {
  assert.deepEqual(counter(1.3, { z: -52, yaw: Math.PI }), { razor: 38, damage: 0 })
})

test('Level fire and a bash above the Razor still miss', () => {
  assert.deepEqual(counter(1.3, { fire: true }), { razor: 100, damage: 20 })
  assert.equal(counter(1.3, { feet: 0.65 }).razor, 100)
})

test('A sealed door blocks both the bash and claw', () => {
  const { x, z } = gates.find((gate) => gate.zone === 1)
  assert.deepEqual(counter(2.4, { x, z: z + 1.2 }), { razor: 100, damage: 0 })
})
