import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { hurt } from '../scripts/model-review/survival/damage.ts'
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

test('Rush hint counts one second of visible game time across grazes and resets on restart', () => {
  const hint = rushPrompt()
  const g = salvo()
  g.motion.recharge = 0.1
  assert.equal(hint(g, true), false)
  g.motion.recharge = 0
  g.feet = 1
  assert.equal(hint(g, true), false)
  g.feet = 0
  assert.equal(hint(g, true), true)
  g.time += 0.125
  assert.equal(hint(g, true), true)
  assert.equal(hint(g, false), false)
  g.time += 5
  assert.equal(hint(g, true), true)
  for (let frame = 0; frame < 120; frame++) assert.equal(hint(g, true), true)
  g.time += 0.75
  assert.equal(hint(g, true), true)
  g.time += 0.125
  assert.equal(hint(g, true), false)
  assert.equal(hint(salvo(), true), true)
})

function nextShell(g) {
  const shooter = g.foes.find((f) => f.kind === 'kiln')
  shooter.mark = { ...g.player }
  bombard(g, shooter, silent)
  hazards(g, 0.25, silent)
  g.time += 0.25
  assert.equal(mortarTime(g), 1)
}

function impact(g, hint) {
  hazards(g, 1, silent)
  g.time += 1
  assert.equal(hint(g, mortarTime(g) > 0), false)
  g.hurt = 0
}

test('Two damaging mortars earn just one more second of usable Rush guidance', () => {
  const g = salvo()
  const hint = rushPrompt()
  hazards(g, 0.25, silent)
  assert.equal(hint(g, mortarTime(g) > 0), true)
  impact(g, hint)
  assert.equal(g.hp, 78)
  nextShell(g)
  assert.equal(hint(g, true), false)
  g.run.shield = 2
  impact(g, hint)
  g.run.shield = 0
  nextShell(g)
  assert.equal(hint(g, true), false)
  hurt(g, g.player, 5, 'Melee', silent)
  impact(g, hint)
  assert.equal(g.hp, 73)
  nextShell(g)
  assert.equal(hint(g, true), false)
  impact(g, hint)
  assert.equal(g.hp, 51)
  nextShell(g)
  g.motion.recharge = 0.5
  assert.equal(hint(g, true), false)
  g.motion.recharge = 0
  assert.equal(hint(g, true), true)
  impact(g, hint)
  nextShell(g)
  assert.equal(hint(g, true), false)
  impact(g, hint)
  nextShell(g)
  assert.equal(hint(g, true), false)
})

test('A successful Rush after the first hint expires prevents the reminder', () => {
  const hint = rushPrompt()
  const g = salvo()
  hazards(g, 0.25, silent)
  assert.equal(hint(g, mortarTime(g) > 0), true)
  impact(g, hint)
  nextShell(g)
  hazards(g, 0.9, silent)
  assert.equal(hint(g, mortarTime(g) > 0), false)
  step(g, { ...neutral, dodge: true }, 1 / 60, silent)
  for (let i = 0; i < 80; i++) step(g, neutral, 1 / 60, silent)
  assert.equal(g.hp, 78)
  nextShell(g)
  impact(g, hint)
  assert.equal(g.hp, 56)
  nextShell(g)
  assert.equal(hint(g, true), false)
})

test('Leaving the blast with Rush only counts if the player stays clear until impact', () => {
  for (const returnToBlast of [false, true]) {
    const g = salvo()
    const hint = rushPrompt()
    g.player.z -= 2
    hazards(g, 0.25, silent)
    assert.equal(hint(g, mortarTime(g) > 0), true)
    step(g, { ...neutral, dodge: true }, 1 / 60, silent)
    for (let i = 0; i < 12; i++) step(g, neutral, 1 / 60, silent)
    assert.equal(mortarTime(g), 0)
    assert.equal(hint(g, false), false)
    for (let i = 0; i < 68; i++)
      step(g, returnToBlast && i < 30 ? { ...neutral, forward: -1 } : neutral, 1 / 60, silent)
    assert.equal(g.hp, returnToBlast ? 78 : 100)
    nextShell(g)
    assert.equal(hint(g, true), returnToBlast)
  }
})

test('An already protected Rush does not retire guidance', () => {
  for (const protection of ['shield', 'recent hit', 'vault']) {
    const g = salvo()
    const hint = rushPrompt()
    const shell = g.run.dangers[0]
    shell.age = 1.15
    if (protection === 'shield') g.run.shield = 0.5
    if (protection === 'recent hit') hurt(g, g.player, 5, 'Melee', silent)
    if (protection === 'vault') {
      const { x, z } = gates[0]
      g.player = { x, z: z + 1.5 }
      Object.assign(shell, { x, z: z - 1.5 })
      g.run.dangers.length = 1
    }
    assert.equal(mortarTime(g), 0)
    step(g, { ...neutral, dodge: true, side: 1 }, 1 / 60, silent)
    for (let i = 0; i < 80; i++) step(g, neutral, 1 / 60, silent)
    assert.equal(g.hp, protection === 'recent hit' ? 95 : 100)
    nextShell(g)
    assert.equal(hint(g, true), true, protection)
  }
})

test('A Rush that leaves the player exposed does not retire the hint', () => {
  const g = salvo()
  const hint = rushPrompt()
  g.run.dangers[0].age = 0.25
  assert.equal(hint(g, mortarTime(g) > 0), true)
  step(g, { ...neutral, dodge: true }, 1 / 60, silent)
  assert.ok(mortarTime(g))
  assert.equal(hint(g, true), false)
  for (let i = 0; i < 80; i++) step(g, neutral, 1 / 60, silent)
  assert.ok(g.hp < 100)
  assert.equal(hint(g, true), true)
})

test('Using Rush during a warning retires the hint even when immunity hides the danger', () => {
  const g = salvo()
  const hint = rushPrompt()
  g.run.dangers[0].age = 1.15
  assert.equal(hint(g, mortarTime(g) > 0), true)
  step(g, { ...neutral, dodge: true }, 1 / 60, silent)
  assert.ok(g.motion.dash)
  assert.equal(mortarTime(g), 0)
  assert.equal(hint(g, false), false)
  for (let i = 0; i < 80; i++) step(g, neutral, 1 / 60, silent)
  assert.equal(g.hp, 100)
  assert.equal(g.motion.recharge, 0)
  assert.equal(hint(g, true), false)
})

test('The first close or phase smash teaches the jump during windup, once per run', () => {
  for (const phase of [false, true]) {
    const g = newGame('jaw', createRun())
    Object.assign(g.run, { boss: true, pack: 9, spawnTimer: 30 })
    g.run.cooldown.driver = 30
    const press = g.foes.at(-1)
    Object.assign(press, {
      live: true,
      awake: true,
      x: 0,
      z: phase ? -9 : 22,
      max: 6000,
      hp: phase ? 1500 : 6000,
      stage: phase ? 1 : 0,
    })
    const tick = () => step(g, neutral, 1 / 60, silent)
    if (phase) {
      tick()
      assert.doesNotMatch(g.notice, /jump/i)
      press.z = 12
    }
    tick()
    assert.equal(press.attack, 'smash')
    assert.ok(press.charge >= 0.9)
    assert.match(g.notice, /jump the ring/i)
    assert.ok(g.message >= press.charge)
    assert.equal(g.run.dangers.length, 0)
    for (let i = 0; i < 90 && press.charge; i++) tick()
    assert.ok(g.run.dangers.some((d) => d.kind === 'wave'))
    press.z = 22
    press.recovery = 0
    g.message = 0
    tick()
    assert.equal(press.attack, 'smash')
    assert.ok(press.charge)
    assert.equal(g.message, 0)
  }
})
