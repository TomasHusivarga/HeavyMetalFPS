import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance } from '../scripts/model-review/house/map.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'

const silent = () => {}
const use = { ...neutral, use: true }
function arrive(seed, zone = 3, looted = true) {
  const g = newGame('jaw', createRun({ seed }))
  const amp = g.run.amps.find((a) => a.zone === zone)
  if (looted) g.run.field.breach(gates.find((gate) => gate.zone === zone).secret)
  g.run.cases.find((c) => c.zone === zone && c.hidden).opened = looted
  g.player = { x: amp.x, z: amp.z + 2.5 }
  g.feet = terrain(g.player)
  Object.assign(g.run, { elapsed: 14, pack: 4, spawnTimer: 0.25 })
  step(g, use, 1 / 120, silent)
  assert.ok(amp.active)
  assert.ok(!g.foes.some((f) => f.live))
  return g
}

test('Undertow uses one scheduled slot for a visible hook that punishes standing still', () => {
  for (const seed of [1, 42, 123]) {
    const g = arrive(seed)
    for (let i = 0; i < 32; i++) step(g, neutral, 1 / 120, silent)
    const pack = g.foes.filter((f) => f.live)
    assert.equal(pack.length, 6)
    const guard = pack.find((f) => f.variant === 'hook')
    assert.ok(guard, 'No Meathook in the first holding pack')
    assert.ok(guard.spawn > 0 && !guard.charge && !guard.elite)
    assert.ok(g.run.field.open(guard, cast.snare.r))
    assert.ok(g.run.field.sight(guard, g.player, 0.054))
    assert.ok(distance(guard, g.player) >= 9 && distance(guard, g.player) < 14)
    let warning = 0
    for (let i = 0; i < 250 && !g.run.tether.time; i++) {
      step(g, neutral, 1 / 120, silent)
      if (guard.attack === 'hook' && guard.charge) warning++
    }
    assert.ok(warning >= 108)
    assert.ok(g.run.tether.time && g.hp < 100)
  }
})

test('A sidestep keeps the circuit charging and repeated use cannot summon a second guard', () => {
  const g = arrive(123)
  const amp = g.run.amps.find((a) => a.zone === 3)
  const guards = new Set()
  let dodge = 0
  for (let i = 0; i < 400; i++) {
    for (const f of g.foes) {
      if (!f.live || f.variant !== 'hook') continue
      guards.add(f)
      if (f.charge && !dodge) dodge = i + 40
    }
    step(g, i < dodge ? { ...use, side: 1 } : use, 1 / 120, silent)
    assert.equal(g.run.tether.time, 0)
  }
  assert.ok(g.run.pack >= 6 && amp.charge > 0.33)
  assert.equal(guards.size, 1)
  assert.ok(dodge > 0)
})

test('Facing the vault wall rules out a blind flank, leaving the next open lane available', () => {
  const g = arrive(123)
  g.player.x += 7
  g.yaw = Math.PI
  for (let i = 0; i < 40; i++) step(g, neutral, 1 / 120, silent)
  assert.equal(g.foes.filter((f) => f.live).length, 6)
  assert.ok(!g.foes.some((f) => f.live && f.variant === 'hook'))
  g.yaw = 0
  for (let i = 0; i < 300; i++) step(g, neutral, 1 / 120, silent)
  assert.ok(g.foes.some((f) => f.live && f.variant === 'hook'))
})

test('The early approach without vault loot and the Cinder pack retain their usual enemies', () => {
  const early = arrive(123, 3, false)
  for (let i = 0; i < 40; i++) step(early, use, 1 / 120, silent)
  assert.ok(!early.foes.some((f) => f.live && f.variant === 'hook'))
  const cinder = arrive(123, 1)
  for (let i = 0; i < 40; i++) step(cinder, neutral, 1 / 120, silent)
  assert.ok(cinder.foes.some((f) => f.live && f.kind === 'kiln'))
  assert.ok(!cinder.foes.some((f) => f.live && f.variant === 'hook'))
})
