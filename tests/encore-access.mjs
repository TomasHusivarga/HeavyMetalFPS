import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance, move } from '../scripts/model-review/house/map.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import {
  bearings,
  districts,
  extent,
  local,
  terrain,
} from '../scripts/model-review/survival/land.ts'
import { pick } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { buildings, caches, gates } from '../scripts/model-review/survival/venues.ts'

const dt = 1 / 120
const silent = () => {}

function excursion() {
  const run = createRun()
  Object.assign(run, { pack: 1, spawnTimer: 1000 })
  const g = newGame('jaw', run)
  const start = { ...g.player }
  const rewards = []
  function advance(input) {
    step(g, { ...neutral, ...input }, dt, silent)
    if (!run.field.open(g.player, suit.radius))
      assert.fail(`Blocked at ${JSON.stringify(g.player)}`)
    assert.equal(g.y, terrain(g.player) + suit.eye)
    if (run.offer) {
      rewards.push(run.offer.type)
      assert.ok(pick(g, 0))
    }
  }
  function sprint(goal) {
    assert.ok(run.field.reachable(g.player, goal))
    for (let i = 0; i < 30 / dt; i++) {
      if (distance(g.player, goal) < 0.1) return
      const next = run.field.course(g.player, goal, suit.radius)
      g.yaw = Math.atan2(next.x - g.player.x, g.player.z - next.z)
      advance({ forward: 1, sprint: true })
    }
    assert.fail(`Stalled at ${JSON.stringify(g.player)} en route to ${JSON.stringify(goal)}`)
  }
  return { g, run, start, rewards, advance, sprint }
}

test('Load-in halls have separate roofs and a clear sprint through each bay', () => {
  const { field } = createRun()
  for (const hall of buildings.filter((b) => !b.chapel)) {
    const across = hall.face % 2 ? hall.d : hall.w
    const edge = (side, end) => {
      const offset = local(hall.face, side, end * (across / 2 + suit.radius))
      return { x: hall.x + offset.x, z: hall.z + offset.z }
    }
    for (const side of [-1.88, 0, 1.88]) {
      const from = edge(side, -1),
        to = edge(side, 1)
      assert.ok(field.sight(from, to, suit.radius), JSON.stringify({ hall, side }))
    }
    for (const other of buildings) {
      if (other === hall) continue
      const dx = Math.abs(hall.x - other.x) - (hall.w + other.w) / 2
      const dz = Math.abs(hall.z - other.z) - (hall.d + other.d) / 2
      assert.ok(Math.max(dx, dz) >= 2, JSON.stringify({ hall, other }))
    }
  }
})

test('Each main entrance leaves a clear center lane to see and reach the amp', () => {
  const { field, amps } = createRun()
  for (const hall of buildings.filter((b) => b.chapel)) {
    const amp = amps.find((a) => a.zone === hall.zone)
    const near = local(hall.face, 0, -2)
    const approach = { x: amp.x + near.x, z: amp.z + near.z }
    for (const side of [-3, 0, 3]) {
      const offset = local(hall.face, side, -42)
      const from = { x: hall.x + offset.x, z: hall.z + offset.z }
      assert.ok(field.sight(from, approach, suit.radius), JSON.stringify({ hall, side }))
      assert.ok(field.sight(from, amp))
    }
  }
})

test('All ten regular cases can be collected from spawn with a route back', () => {
  const cases = caches.filter((c) => !c.hidden)
  assert.equal(cases.length, 10)
  for (const box of cases) {
    const { run, sprint, start, rewards } = excursion()
    sprint(box)
    assert.ok(run.cases.find((c) => distance(c, box) === 0).opened)
    sprint(start)
    assert.deepEqual(
      rewards,
      run.cases.filter((c) => c.opened).map(() => 'treasure'),
    )
    assert.equal(run.field.broken.size, 0)
  }
})

test('All four districts have a guarded reward and a solid perimeter at armor contact', () => {
  const { run } = excursion()
  const zones = bearings.map((_, i) => i + 1)
  assert.deepEqual(
    run.amps.map((a) => a.zone),
    zones,
  )
  assert.deepEqual(
    gates.map((gate) => gate.zone),
    zones,
  )
  assert.deepEqual(
    run.cases.filter((c) => c.hidden).map((c) => c.zone),
    zones,
  )
  for (const zone of zones) {
    const p = local(zone, 0, extent - 1)
    const dir = local(zone, 0, 1)
    for (let i = 0; i < 10; i++) move(p, dir.x * 0.1, dir.z * 0.1, suit.radius, true)
    assert.ok(run.field.open(p, suit.radius))
    assert.ok(!run.field.open(p, suit.radius + 0.001))
    assert.ok(run.field.trace(p, dir.x, dir.z, 1, suit.radius) < 1e-8)
    assert.equal(run.field.trace(p, -dir.x, -dir.z, 1, suit.radius), 1)
  }
})

for (const gate of gates) {
  const name = districts[gate.zone].name
  const [x, z] = bearings[gate.zone - 1]
  test(`${name} from spawn, hold amp, rush off-center, loot vault and return`, () => {
    const { g, run, sprint, start, advance, rewards } = excursion()
    const amp = run.amps.find((a) => a.zone === gate.zone)
    const box = run.cases.find((c) => c.zone === gate.zone && c.hidden)
    sprint({ x: amp.x - 2 * x, z: amp.z - 2 * z })
    for (let i = 0; i < 10 / dt; i++) advance({ use: i === 0 })
    assert.ok(amp.done && run.circuits.has(gate.zone))
    const offset = gate.zone % 2 ? 1.8 : -1.8
    sprint({ x: gate.x - 3 * x + offset * z, z: gate.z - 3 * z - offset * x })
    g.yaw = Math.atan2(x, -z)
    for (let i = 0; i < 60; i++) advance({ forward: 1 })
    assert.ok(run.field.solid(gate))
    assert.ok(!run.field.reachable(g.player, box))
    assert.ok(!box.opened)
    for (let i = 0; i < suit.burst / dt; i++) advance({ dodge: i === 0, forward: 1 })
    assert.ok(!run.field.solid(gate))
    sprint(box)
    assert.ok(box.opened)
    sprint(start)
    assert.deepEqual(
      rewards.filter((r) => r !== 'treasure'),
      ['amp', 'vault'],
    )
    assert.equal(run.chests, run.cases.filter((c) => c.opened).length)
  })

  test(`${name} frame allows sliding and retreat on both jambs but blocks penetration`, () => {
    const { field } = excursion().run
    field.breach(gate.secret)
    for (const sign of [-1, 1]) {
      const p = { x: gate.x, z: gate.z }
      const lateral = { x: sign * z, z: -sign * x }
      for (let i = 0; i < 30; i++) move(p, lateral.x * 0.07, lateral.z * 0.07, suit.radius, true)
      assert.ok(field.open(p, suit.radius))
      assert.ok(field.trace(p, lateral.x, lateral.z, 1, suit.radius) < 1e-8)
      assert.equal(field.trace(p, -lateral.x, -lateral.z, 1, suit.radius), 1)
      for (const dir of [-1, 1]) {
        const yaw = Math.atan2(dir * x, -dir * z)
        assert.equal(field.trace(p, Math.sin(yaw), -Math.cos(yaw), 2, suit.radius), 2)
        const q = { ...p }
        for (let i = 0; i < 30; i++) move(q, (dir * x) / 15, (dir * z) / 15, suit.radius, true)
        assert.ok(distance(p, q) > 1.99)
        assert.ok(field.sight(p, q, suit.radius))
      }
    }
  })
}
