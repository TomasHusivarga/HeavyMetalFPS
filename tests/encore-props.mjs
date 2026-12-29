import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance, move } from '../scripts/model-review/house/map.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { local, terrain } from '../scripts/model-review/survival/land.ts'
import { pursuit } from '../scripts/model-review/survival/pursuit.ts'
import { collect, hint } from '../scripts/model-review/survival/rewards.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'

const silent = () => {}

test('All seven species find a clear route around the tank next to Split Rail', () => {
  const run = createRun()
  newGame('jaw', run)
  const goal = { x: 116.72, z: 105.01 }
  const deck = run.stages.find((s) => s.id === 'split').deck
  assert.ok(run.field.open(goal, suit.radius))
  for (const [kind, { r }] of Object.entries(cast)) {
    const p = { kind, x: kind === 'press' ? deck.x + 1.5 : deck.x, z: deck.z }
    assert.ok(run.field.open(p, r), kind)
    assert.ok(!run.field.sight(p, goal), kind)
    for (let i = 0; i < 80 && !run.field.sight(p, goal); i++) {
      const q = run.field.course(p, goal)
      assert.ok(run.field.sight(p, q, r), kind + ' cannot fit on the proposed segment')
      const d = distance(p, q)
      assert.ok(d > 0, kind + ' stalled')
      const fraction = Math.min(1, 0.6 / d)
      move(p, (q.x - p.x) * fraction, (q.z - p.z) * fraction, r, true)
      assert.ok(run.field.open(p, r), kind)
    }
    assert.ok(run.field.sight(p, goal), kind + ' never saw the player')
  }
})

test('Enemies can attack from every open cardinal approach around drums and consoles', () => {
  const run = createRun()
  const g = newGame('jaw', run)
  for (const kind of ['razor', 'snare', 'jaw-heavy', 'kiln']) {
    const f = g.foes.find((foe) => foe.kind === kind)
    const initial = { ...f, awake: true, live: true, hp: 100 }
    for (const b of [...run.amps, ...run.barrels]) {
      let approaches = 0
      for (const [x, z] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        Object.assign(f, initial, { x: b.x + x * 5, z: b.z + z * 5 })
        g.player = { x: b.x - x * 4, z: b.z - z * 4 }
        if (!run.field.open(f, cast[kind].r) || !run.field.open(g.player, suit.radius)) continue
        approaches++
        for (let i = 0; i < 8 * 120 && !f.charge; i++) {
          pursuit(g, 1 / 120, silent)
          assert.ok(run.field.open(f, cast[kind].r))
        }
        assert.ok(f.charge, JSON.stringify({ kind, b, x, z, goal: f.goal }))
      }
      assert.ok(approaches > 0, JSON.stringify({ kind, b }))
    }
    f.live = false
  }
})

test('All four faces of each console stop bodies, shield low shots and allow charging', () => {
  const run = createRun()
  const g = newGame('jaw', run)
  assert.equal(run.amps.length, 4)
  for (const amp of run.amps) {
    const floor = terrain(amp)
    for (const side of [-1, 1]) {
      for (const cross of [true, false]) {
        const { x, z } = local(amp.zone, cross ? side : 0, cross ? 0 : side)
        const p = { x: amp.x - 3 * x, z: amp.z - 3 * z }
        const stop = 3 - (cross ? 1.18 : 0.555)
        assert.ok(Math.abs(run.field.trace(p, x, z, 6, 0, floor + 1.53) - stop) < 1e-6)
        assert.equal(run.field.trace(p, x, z, 6, 0, floor + 1.55), 6)
        assert.ok(run.field.sight(p, amp))
        assert.ok(!run.field.sight(p, { x: amp.x + 3 * x, z: amp.z + 3 * z }))
        g.player = { ...p }
        move(g.player, 3 * x, 3 * z, suit.radius, true)
        assert.ok(Math.abs(distance(g.player, p) - stop + suit.radius) < 1e-6)
        assert.ok(run.field.open(g.player, suit.radius))
        amp.active = false
        assert.match(hint(g), /Crank/)
        collect(g, true, 1 / 120, silent)
        assert.ok(amp.active)
      }
    }
    assert.ok(amp.charge > 0)
    amp.done = true
    assert.ok(!run.field.open(amp, suit.radius))
  }
})

test('Live drums stop movement until shot, then let the blast and the Roadie through', () => {
  const run = createRun()
  const g = newGame('jaw', run)
  assert.equal(run.barrels.length, 58)
  for (const drum of run.barrels) assert.ok(!run.field.open(drum, suit.radius))
  const b = run.barrels[0]
  const p = { x: b.x, z: b.z + 4 }
  const goal = { x: b.x, z: b.z - 3 }
  assert.ok(run.field.sight(p, goal))
  assert.ok(!run.field.sight(p, goal, suit.radius))
  assert.ok(run.field.reachable(p, goal))
  assert.notDeepEqual(run.field.course(p, goal), goal)
  g.player = { ...p }
  move(g.player, 0, -4, suit.radius, true)
  assert.ok(Math.abs(distance(g.player, b) - 0.55 - suit.radius) < 1e-6)
  const foe = g.foes[0]
  Object.assign(foe, { ...goal, live: true, hp: 400, spawn: 0 })
  g.yaw = 0
  g.pitch = Math.atan2(terrain(b) + 0.81 - g.y, distance(g.player, b))
  shoot(g, false, silent)
  assert.ok(!b.lit && foe.hp < 200)
  assert.equal(run.field.course(p, goal), goal)
  move(g.player, 0, goal.z - g.player.z, suit.radius, true)
  assert.deepEqual(g.player, goal)
  assert.ok(!createRun().field.open(b, suit.radius))
})

test('Removing or disabling drums leaves no collision at their original positions', () => {
  const run = createRun()
  const [first, second, third] = run.barrels
  run.barrels.shift()
  second.lit = false
  assert.ok(run.field.open(first, suit.radius))
  assert.ok(run.field.open(second, suit.radius))
  assert.ok(!run.field.open(third, suit.radius))
  run.barrels.length = 0
  assert.ok(run.field.open(third, suit.radius))
  const fresh = createRun()
  fresh.barrels = []
  assert.ok(fresh.field.open(first, suit.radius))
})
