import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { shootFan } from '../scripts/model-review/survival/hazards.ts'
import { createRun, duration } from '../scripts/model-review/survival/run.ts'

function showdown() {
  const g = newGame('jaw', createRun())
  Object.assign(g.run, { boss: true, elapsed: duration, pack: 9, spawnTimer: 30 })
  g.run.cooldown.driver = 30
  const press = g.foes.at(-1)
  Object.assign(press, { live: true, awake: true, x: 0, z: 12, max: 6000, hp: 6000 })
  return { g, press }
}

test('Crossing both Press thresholds during a charge preserves the miss, salvo and shockwave in order', () => {
  for (const hz of [30, 120]) {
    const { g, press } = showdown()
    const events = []
    const tick = () => step(g, neutral, 1 / hz, (e) => events.push(e))
    tick()
    assert.equal(press.attack, 'charge')
    press.hp = 1500
    g.player.x = 6
    for (let i = 0; i < 2 * hz && press.charge; i++) tick()
    assert.equal(press.stage, 0)
    assert.ok(events.includes('miss'))
    assert.equal(g.hp, 100)
    tick()
    assert.equal(press.stage, 1)
    assert.equal(press.attack, 'salvo')
    for (let i = 0; i < 2 * hz && press.charge; i++) tick()
    assert.ok(g.run.dangers.some((d) => d.kind === 'shell'))
    assert.equal(g.run.dangers.filter((d) => d.kind === 'spit').length, 5)
    tick()
    assert.equal(press.stage, 2)
    assert.equal(press.attack, 'smash')
    for (let i = 0; i < 2 * hz && press.charge; i++) tick()
    assert.equal(g.run.dangers.filter((d) => d.kind === 'wave').length, 1)
  }
})

test('Feedback killing the Press on charge contact clears hazards and resolves victory once', () => {
  const { g, press } = showdown()
  g.run.circuits.add(4)
  const events = []
  const tick = () => step(g, neutral, 1 / 120, (e) => events.push(e))
  press.angle = Math.PI
  shootFan(g, press, 1, (e) => events.push(e))
  tick()
  assert.equal(press.attack, 'charge')
  press.hp = 1
  for (let i = 0; i < 2 * 120 && !g.run.bossDown; i++) {
    assert.equal(g.run.dangers.length, 1)
    tick()
  }
  assert.ok(g.run.bossDown)
  assert.equal(g.run.dangers.length, 0)
  for (let i = 0; i < 2 * 120 && g.result === 'playing'; i++) tick()
  assert.equal(g.result, 'won')
  assert.equal(g.run.kills, 1)
  assert.deepEqual(
    events.filter((e) => e === 'hurt' || e === 'gib'),
    ['hurt', 'gib'],
  )
})
