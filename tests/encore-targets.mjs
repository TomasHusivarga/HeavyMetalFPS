import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'

const none = () => {}

test('Piercing shots spend their boost once and lose power in distance order', () => {
  const g = newGame('jaw', createRun())
  g.run.boosted = true
  g.run.rank.slugs = 1
  g.pitch = Math.atan(-0.2)
  const [last, middle, first] = g.foes.filter((f) => f.kind === 'jaw-heavy')
  for (const [i, f] of [first, middle, last].entries())
    Object.assign(f, { live: true, hp: 256, x: 0, z: 22 - i * 2 })
  shoot(g, false, none)
  assert.equal(first.hp, 256 - 182.16)
  assert.equal(middle.hp, 256 - 182.16 * 0.78)
  assert.equal(last.hp, 256)
  assert.equal(g.run.boosted, false)
  assert.equal(g.run.autoDamage, 0)
})

test('Frontal armor reduces automatic fire and a precision kill credits only remaining health', () => {
  const g = newGame('jaw', createRun())
  const guard = g.foes.find((f) => f.kind === 'jaw-heavy')
  Object.assign(guard, { live: true, variant: 'guard', angle: 0, hp: 100, x: 0, z: 21 })
  hit(g, guard, 80, 'support', none)
  assert.equal(guard.hp, 80)
  hit(g, guard, 145, 'gun', none, g.player, true)
  assert.equal(guard.hp, 0)
  assert.equal(g.run.damageDealt, 100)
  assert.equal(g.run.autoDamage, 20)
  assert.equal(g.run.precision, 1)
  assert.equal(g.run.manual, 1)
})
