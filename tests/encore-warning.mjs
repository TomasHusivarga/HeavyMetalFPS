import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { bombard, hazards } from '../scripts/model-review/survival/hazards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'
import { mortarTime, rushPrompt } from '../scripts/model-review/survival/warning.ts'

const silent = () => {}

function salvo(kind = 'kiln') {
  const g = newGame('jaw', createRun())
  const shooter = g.foes.find((f) => f.kind === kind)
  shooter.mark = { ...g.player }
  bombard(g, shooter, silent)
  return g
}

test('Mortars and boss salvos warn only in the final second inside the blast', () => {
  for (const kind of ['kiln', 'press']) {
    const g = salvo(kind)
    const shell = g.run.dangers[0]
    hazards(g, 0.24, silent)
    assert.equal(mortarTime(g), 0)
    hazards(g, 0.01, silent)
    assert.equal(mortarTime(g), 1)
    g.player.x = shell.x + shell.radius
    assert.equal(mortarTime(g), 0)
    g.player.x -= 0.01
    assert.equal(mortarTime(g), 1)
    g.player.x = shell.x
    hazards(g, 0.99, silent)
    assert.ok(mortarTime(g) > 0)
    hazards(g, 0.02, silent)
    assert.ok(g.hp < 100)
    assert.equal(mortarTime(g), 0)
  }
})

test('A Rush or recent hit protects only against impacts before immunity ends', () => {
  const g = salvo()
  const shell = g.run.dangers[0]
  shell.age = shell.life - 0.125
  g.motion.dash = 0.18
  assert.equal(mortarTime(g), 0)
  g.motion.dash = 0.05
  assert.equal(mortarTime(g), 0.125)
  g.hurt = 0.3
  assert.equal(mortarTime(g), 0)
  g.hurt = 0.2
  assert.equal(mortarTime(g), 0.125)
})

test('A sealed door blocks both the warning and the hit until breached', () => {
  const { x, z } = gates[0]
  for (const breached of [false, true]) {
    const g = salvo()
    if (breached) g.run.field.breach(0)
    g.player = { x, z: z - 1.5 }
    Object.assign(g.run.dangers[0], { x, z: z + 1.5, age: 0.75 })
    assert.equal(mortarTime(g), breached ? 0.5 : 0)
    hazards(g, 0.51, silent)
    assert.equal(g.hp < 100, breached)
  }
})

test('Show the earliest exposed hit after protection expires, ignoring friendly fire', () => {
  const g = salvo()
  const [first, second] = g.run.dangers
  first.age = first.life - 0.25
  Object.assign(second, g.player, { age: second.life - 0.5 })
  g.run.dangers.push({ ...first, kind: 'fire', age: 1.2 })
  g.run.dangers.reverse()
  assert.equal(mortarTime(g), 0.25)
  g.run.shield = 0.4
  assert.equal(mortarTime(g), 0.5)
  g.run.shield = 1
  assert.equal(mortarTime(g), 0)
  g.run.shield = 0
  g.run.bossDown = true
  assert.equal(mortarTime(g), 0)
})

test('Rush hint waits for readiness, lasts one exposure and resets on restart', () => {
  const hint = rushPrompt()
  const g = salvo()
  g.motion.recharge = 0.1
  assert.equal(hint(g, true), false)
  g.motion.recharge = 0
  g.feet = 1
  assert.equal(hint(g, true), false)
  g.feet = 0
  assert.equal(hint(g, true), true)
  assert.equal(hint(g, true), true)
  assert.equal(hint(g, false), false)
  assert.equal(hint(g, true), false)
  assert.equal(hint(salvo(), true), true)
})
