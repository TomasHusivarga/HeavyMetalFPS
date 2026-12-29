import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { impacts } from '../scripts/model-review/house/impact.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { local, terrain } from '../scripts/model-review/survival/land.ts'
import { enemySlot } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { studImpact } from '../scripts/model-review/survival/stud.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'
import { impactState } from './impact-state.mjs'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene } = game('@babylonjs/core')

function stage(t) {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  t.mock.method(Math, 'random', () => 0.5)
  const g = newGame('shotgun', createRun())
  const fx = impacts(scene)
  return {
    g,
    fx,
    marks: () => impactState(scene, 'spatter'),
    shards: () => impactState(scene, 'shard'),
  }
}

test('A stud sparks back from the struck face and runs down only while the seal exists', (t) => {
  const { g, fx, marks, shards } = stage(t)
  for (const gate of gates) {
    const along = (distance) => {
      const step = local(gate.face, 0, -distance)
      return { x: gate.x + step.x, z: gate.z + step.z }
    }
    const from = along(7)
    const pin = studImpact(
      g.run.field,
      enemySlot(along(2.5), 0, 'snare'),
      from,
      terrain(from) + 2.38,
    )
    g.yaw = Math.atan2(-pin.dx, pin.dz)
    fx.emit(g, 'steel', pin, pin.y)
    fx.update(0.03, 0)
    assert.ok(
      shards().length && shards().every((m) => (m.x - pin.x) * pin.dx + (m.z - pin.z) * pin.dz < 0),
    )
    const first = marks()
    assert.ok(first.length >= 2)
    fx.update(0.8, 0)
    assert.ok(marks().some((m, i) => m.y < first[i].y - 0.08))
    assert.ok(
      marks().every(
        (m) => Math.abs((m.x - pin.x) * pin.dx + (m.z - pin.z) * pin.dz) < 0.018 && m.y > gate.y,
      ),
    )
    g.run.field.breach(gate.secret)
    fx.update(0, 0)
    assert.equal(marks().length, 0)
    fx.emit(g, 'steel', pin, pin.y)
    fx.update(0, 0)
    assert.equal(shards().length + marks().length, 0)
  }
})

test('A centred lethal shotgun pattern fans across steel while a shoulder clip stays tight', (t) => {
  const { g, fx, marks, shards } = stage(t)
  const [gate] = gates
  const step = local(gate.face, 0, 1)
  function fire(side) {
    fx.reset()
    const f = g.foes.find((foe) => foe.kind === 'snare')
    Object.assign(f, {
      x: gate.x - 2 * step.x + step.z * side,
      z: gate.z - 2 * step.z - step.x * side,
      live: true,
      hp: 80,
    })
    g.player = { x: gate.x - 6 * step.x, z: gate.z - 6 * step.z }
    g.yaw = Math.atan2(step.x, -step.z)
    g.pitch = 0
    g.y = gate.y + 1.4
    shoot(g, false, (...event) => fx.emit(g, ...event))
    assert.equal(f.hp, 0)
    fx.update(0.05, 0)
    function span(rows) {
      const cross = rows.map((m) => m.x * step.z - m.z * step.x)
      return Math.max(...cross) - Math.min(...cross)
    }
    assert.ok(marks().length >= 2)
    return { wall: span(marks()), air: span(shards()) }
  }
  const centre = fire(0)
  const edge = fire(0.6)
  assert.ok(centre.wall > 1 && edge.wall < centre.wall / 2)
  assert.ok(centre.air > 0.2 && edge.air < centre.air / 2)
  fx.reset()
  fx.update(1, 0)
  assert.equal(marks().length + shards().length, 0)
})

test('Cone faces only spark and reused floor slots never inherit a wall run', (t) => {
  const { g, fx, marks, shards } = stage(t)
  const target = enemySlot({ x: 12, z: -22 }, 0, 'razorwire')
  const cone = studImpact(g.run.field, target, { x: 9, z: -16 }, 2.38)
  fx.emit(g, 'steel', cone, cone.y)
  fx.update(0.03, 0)
  assert.ok(shards().length)
  assert.equal(marks().length, 0)
  const from = { x: -31, z: -115 }
  g.run.field.breach(0)
  const pin = studImpact(g.run.field, enemySlot({ x: -31, z: -126 }, 0), from, 8.38)
  for (let i = 0; i < 40; i++) fx.emit(g, 'steel', pin, pin.y)
  fx.update(0.03, 0)
  assert.equal(marks().length, 96)
  assert.equal(shards().length, 110)
  assert.ok(marks().every((m) => Math.abs(m.z - pin.z) < 0.02))
  for (let i = 0; i < 96; i++) fx.emit(g, 'fall', from, terrain(from))
  fx.update(0.3, 0)
  assert.equal(marks().length, 96)
  assert.ok(marks().every((m) => Math.abs(m.y - terrain(from) - 0.009) < 1e-5))
})
