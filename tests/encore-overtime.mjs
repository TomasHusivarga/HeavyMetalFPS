import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { beginEncore } from '../scripts/model-review/survival/director.ts'
import { pick } from '../scripts/model-review/survival/rewards.ts'
import {
  createRun,
  duration,
  remainingSeconds,
  waveCount,
} from '../scripts/model-review/survival/run.ts'
import { playRun } from './encore-player.mjs'

const none = () => {}

function finish(g) {
  const boss = g.foes.at(-1)
  assert.ok(boss.live && boss.spawn > 1)
  for (let i = 0; i < 180 && boss.spawn; i++) {
    if (g.run.offer) {
      const remaining = boss.spawn
      step(g, neutral, 1 / 120, none)
      assert.equal(boss.spawn, remaining)
      assert.ok(pick(g, 0))
    }
    step(g, neutral, 1 / 120, none)
  }
  assert.equal(boss.spawn, 0)
  const bank = g.run.bank
  hit(g, boss, boss.max, 'gun', none)
  assert.equal(g.run.bossDown, true)
  assert.equal(beginEncore(g), false)
  for (let i = 0; i < 200; i++) step(g, neutral, 1 / 120, none)
  assert.equal(g.result, 'won')
  assert.ok(g.run.bank >= bank + 150)
}

function showdown(weapon = 'jaw') {
  const g = newGame(weapon, createRun({ seed: 123 }))
  Object.assign(g.run, { elapsed: duration, pack: 10, wave: 11 })
  step(g, neutral, 1 / 120, none)
  return g
}

test('Only a completed survival victory can start an Encore, once per win', () => {
  const house = newGame()
  house.result = 'won'
  assert.equal(beginEncore(house), false)
  const g = showdown('shotgun')
  assert.equal(beginEncore(g), false)
  g.result = 'won'
  assert.equal(beginEncore(g), false)
  g.result = 'playing'
  finish(g)
  const r = g.run
  g.result = 'dead'
  assert.equal(beginEncore(g), false)
  g.result = 'won'
  Object.assign(g, { hp: 11, loaded: 0, reserve: 0, reload: 1, spare: { loaded: 0, reserve: 0 } })
  Object.assign(r, { banked: true, paid: 179, warning: 1, revived: true, hidden: 1 })
  r.rank.saw = 4
  r.relics.add('encore')
  r.field.breach(0)
  r.amps[0].done = true
  r.circuits.add(1)
  r.tether.time = 0.28
  r.dangers.push({ kind: 'shell', age: 0, life: 0.01 })
  r.fx.push({ kind: 'blast' })
  Object.assign(g.foes[0], { live: true, hp: 100, charge: 0.01 })
  const { elapsed, bank, kills } = r
  const time = g.time
  assert.ok(beginEncore(g))
  assert.equal(beginEncore(g), false)
  assert.equal(g.result, 'playing')
  assert.equal(g.time, time)
  assert.deepEqual([r.elapsed, r.bank, r.kills], [elapsed, bank, kills])
  assert.equal(r.paid, 179)
  assert.ok(!r.banked && r.endless && r.loops === 1 && !r.boss && !r.bossDown)
  assert.ok(r.revived && r.relics.has('encore') && r.rank.saw === 4)
  assert.ok(r.amps[0].done && r.circuits.has(1) && r.field.broken.has(0) && r.hidden === 1)
  assert.equal(g.hp, 41)
  assert.deepEqual([g.loaded, g.spare.loaded, g.reload], [2, 6, 0])
  assert.ok(g.reserve > 0 && g.spare.reserve > 0)
  assert.ok(g.foes.every((f) => !f.live && !f.hp))
  assert.equal(r.dangers.length + r.fx.length + r.tether.time + r.warning, 0)
  step(g, neutral, 1 / 120, none)
  assert.equal(g.hp, 41)
  assert.equal(
    g.foes.some((f) => f.live),
    false,
  )
})

test('Each Encore gets three fresh waves, an elite per wave and a stronger Press', () => {
  const g = showdown()
  const r = g.run
  let health = g.foes.at(-1).max
  finish(g)
  for (const hz of [120, 60]) {
    assert.ok(beginEncore(g))
    assert.equal(waveCount(r), 3)
    assert.equal(remainingSeconds(r), 120)
    const elites = []
    const seen = new Set()
    r.shield = 125
    for (let i = 0; i < 120 * hz; i++) {
      if (r.offer) pick(g, 0)
      assert.equal(r.boss, false)
      assert.equal(r.wave, Math.floor(i / (40 * hz)))
      if (i % hz === 0) assert.equal(remainingSeconds(r), 120 - i / hz)
      step(g, neutral, 1 / hz, none)
      for (const f of g.foes) {
        if (!f.live || !f.elite || seen.has(f)) continue
        seen.add(f)
        elites.push(r.wave)
      }
    }
    assert.deepEqual(elites, [0, 1, 2])
    assert.equal(remainingSeconds(r), 0)
    assert.equal(r.boss, true)
    assert.ok(g.foes.at(-1).max > health)
    health = g.foes.at(-1).max
    finish(g)
  }
  const fresh = newGame('jaw', createRun())
  step(fresh, neutral, 1 / 120, none)
  assert.equal(waveCount(fresh.run), 12)
  assert.equal(remainingSeconds(fresh.run), 480)
  assert.equal(fresh.foes.filter((f) => f.live).length, 3)
})

test('Long runs keep counting wins after Press health caps, even after a blocked arrival', () => {
  const g = showdown()
  finish(g)
  let health = 0
  for (let loop = 1; loop <= 6; loop++) {
    assert.ok(beginEncore(g))
    assert.equal(g.run.loops, loop)
    g.run.elapsed += 120
    const field = g.run.field
    const open = field.open
    field.open = () => false
    step(g, neutral, 1 / 120, none)
    assert.equal(g.run.boss, false)
    field.open = open
    step(g, neutral, 1 / 120, none)
    assert.equal(g.run.boss, true)
    const press = g.foes.at(-1)
    if (loop <= 5) assert.ok(press.max > health)
    else assert.equal(press.max, health)
    health = press.max
    finish(g)
  }
})

test('A Road Crew run can win two Encores with ordinary shots, upgrades and pickups', () => {
  const wins = []
  const game = playRun({
    difficulty: 'road',
    seed: 123,
    seconds: 980,
    sample(g) {
      if (g.result !== 'won') return
      wins.push({ time: g.time, bank: g.run.bank, kills: g.run.kills })
      if (wins.length < 3) assert.ok(beginEncore(g))
    },
  })
  assert.equal(game.result, 'won')
  assert.equal(wins.length, 3)
  for (let i = 1; i < wins.length; i++) {
    assert.ok(wins[i].time > wins[i - 1].time + 120)
    assert.ok(wins[i].bank >= wins[i - 1].bank + 150)
    assert.ok(wins[i].kills > wins[i - 1].kills + 1)
  }
})
