import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { beginEncore } from '../scripts/model-review/survival/director.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { createRun, duration, encoreDuration } from '../scripts/model-review/survival/run.ts'

const silent = () => {}

function showdown() {
  const g = newGame('jaw', createRun())
  Object.assign(g.run, { boss: true, elapsed: duration, pack: 9, spawnTimer: 30 })
  Object.assign(g.foes.at(-1), { live: true, x: 0, z: 23, hp: 1, attack: 'charge', charge: 0.001 })
  return g
}

test('A Driver finish drops the escorts without awarding extra kills or loot', () => {
  const g = showdown()
  const r = g.run
  const press = g.foes.at(-1)
  const escort = g.foes[0]
  Object.assign(escort, { live: true, hp: 45, x: 0, z: 10, elite: true, charge: 0.1 })
  r.tether = { origin: { x: 0, z: 10 }, time: 0.28 }
  r.drops.push({ x: 0, z: 17, age: 0, value: 5, kind: 'gold', pull: false })
  const drops = structuredClone(r.drops)
  const cases = r.cases.length
  g.hp = 1
  r.cooldown.driver = 0
  step(g, neutral, 1 / 120, silent)
  assert.ok(r.bossDown)
  assert.ok(escort.live, 'The escort must fall instead of blinking out')
  assert.equal(escort.charge, 0)
  assert.equal(escort.hp, 0)
  assert.equal(press.charge, 0)
  assert.equal(r.tether.time, 0)
  const position = { ...g.player }
  for (let i = 0; i < 32; i++) step(g, neutral, 1 / 120, silent)
  assert.ok(escort.fall > 0 && escort.fall < 1)
  for (let i = 32; i < 200; i++) step(g, neutral, 1 / 120, silent)
  assert.equal(escort.live, false)
  assert.equal(g.result, 'won')
  assert.equal(g.hp, 1)
  assert.deepEqual(g.player, position)
  assert.deepEqual([r.kills, r.manual, r.elites, r.bank], [1, 0, 0, 150])
  assert.deepEqual(r.drops, drops)
  assert.equal(r.cases.length, cases)
})

test('A fatal retaliation also clears a volley released later in the same tick', () => {
  const g = showdown()
  g.run.cooldown.driver = 5
  g.run.circuits.add(4)
  g.foes.at(-1).z = g.player.z - 5
  for (const [kind, attack] of [
    ['snare', 'hook'],
    ['reliquary', 'spit'],
  ]) {
    const f = g.foes.find((foe) => foe.kind === kind)
    Object.assign(f, {
      live: true,
      hp: 100,
      x: 0,
      z: g.player.z - 10,
      angle: 0,
      attack,
      charge: 0.001,
    })
  }
  const late = []
  step(g, neutral, 1 / 120, (name, p) => {
    if (name === 'slash' && p?.kind === 'reliquary') late.push(name)
  })
  assert.ok(g.run.bossDown)
  assert.deepEqual(late, [], 'An escort released its attack after the Press died')
  assert.equal(g.run.dangers.length, 0)
  assert.equal(g.run.tether.time, 0)
  assert.ok(!g.run.fx.some((fx) => fx.kind === 'hook'))
})

test('The Press hits the floor once per victory, including a fresh Encore', () => {
  const g = showdown()
  for (const hz of [30, 120]) {
    const press = g.foes.at(-1)
    const contacts = []
    const start = g.time
    hit(g, press, press.hp, 'gun', silent)
    assert.ok(g.run.bossDown)
    assert.equal(beginEncore(g), false)
    for (let i = 0; i < hz * 2; i++) {
      step(g, neutral, 1 / hz, (name, p, y) => {
        if (name !== 'fall') return
        assert.equal(p, press)
        assert.equal(y, terrain(press))
        contacts.push(g.time - start)
      })
    }
    assert.equal(contacts.length, 1)
    assert.ok(Math.abs(contacts[0] - Math.ceil((0.68 / 0.75) * hz) / hz) < 1e-8)
    assert.ok(press.age - press.hitAt > 0.28)
    assert.equal(g.result, 'won')
    assert.ok(Math.abs(g.time - start - 1.6) <= 1 / hz + 1e-8)
    if (g.run.endless) break
    assert.ok(beginEncore(g))
    g.run.elapsed = g.run.setStarted + encoreDuration
    step(g, neutral, 1 / hz, silent)
    assert.ok(g.foes.at(-1).live)
    g.foes.at(-1).spawn = 0
  }
})
