import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame, neutral, step } from '../scripts/model-review/house/rules.ts'
import { createRun, duration } from '../scripts/model-review/survival/run.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { distance } from '../scripts/model-review/house/map.ts'
import { caches, altars } from '../scripts/model-review/survival/venues.ts'
import { playRun } from './encore-player.mjs'

const none = () => {}
function finale() {
  const g = newGame('jaw', createRun())
  Object.assign(g.run, { elapsed: duration, pack: 9, boss: true, spawnTimer: 30 })
  Object.assign(g.foes.at(-1), { x: 0, z: -14, hp: 2550, max: 6000, live: true, awake: true })
  g.run.cooldown.driver = 16
  return g
}
test('The Last Press can rejoin a fight after the player crosses districts, preserving injuries and warning before damage', () => {
  for (const a of altars) {
    const g = finale()
    g.player = { x: a.x, z: a.z }
    const press = g.foes.at(-1)
    let frames = 0,
      warnings = 0
    for (let n = 0; n < 10 * 120; n++) {
      step(g, neutral, 1 / 120, (e) => {
        if (e === 'alert') warnings++
      })
      if (press.spawn > 0 && distance(g.player, press) < 32) frames++
      if (frames > 0 && !press.spawn) break
    }
    assert.ok(frames > 120, 'no safe arrival warning at ' + a.zone + ' / ' + frames)
    assert.ok(warnings)
    assert.ok(g.run.field.open(press, cast.press.r))
    assert.ok(g.run.field.sight(press, g.player))
    assert.equal(press.hp, 2550)
    assert.equal(g.hp, 100)
  }
})
test('Stepping into a breached vault cannot make the final battle unreachable', () => {
  const g = finale()
  const room = caches.find((c) => c.hidden)
  g.run.field.breach(0)
  g.run.cases.find((c) => c.hidden).opened = true
  g.player = { x: room.x, z: room.z }
  for (let frame = 0; frame < 120 * 12; frame++) step(g, neutral, 1 / 120, none)
  const press = g.foes.at(-1)
  assert.ok(distance(press, g.player) < 34)
  assert.ok(g.run.field.open(press, cast.press.r - 0.001))
  assert.ok(g.hp < 100 || g.run.dangers.length > 0 || press.charge > 0)
})
test('A support kill on the last tick of a boss attack prevents trades after the win', () => {
  const g = finale()
  const f = g.foes.at(-1)
  Object.assign(f, { z: 23, hp: 1, attack: 'charge', angle: 0, charge: 0.001 })
  g.hp = 1
  g.run.cooldown.driver = 0
  step(g, neutral, 1 / 120, none)
  assert.ok(g.run.bossDown)
  assert.equal(g.hp, 1)
  assert.equal(g.run.kills, 1)
})
test('Full runs include a loss without movement, meaningful drafts and a winnable showdown at normal speed', () => {
  const idle = playRun({ style: 'idle', seconds: 120 })
  assert.equal(idle.result, 'dead')
  assert.ok(idle.seconds > 12)
  const game = playRun({ difficulty: 'road' })
  assert.equal(game.result, 'won', JSON.stringify(game.minute))
  assert.ok(game.seconds > duration + 5 && game.seconds < duration + 110)
  assert.ok(game.auto > 5000 && game.damage > game.auto + 5000)
  assert.ok(game.level >= 15)
  assert.ok(game.drafts.length >= 15)
  assert.ok(game.hits > 1)
})
