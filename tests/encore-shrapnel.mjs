import assert from 'node:assert/strict'
import { test } from 'node:test'
import { battlefield } from '../scripts/model-review/survival/field.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import {
  shardLifetime,
  spawnShrapnel,
  stepShrapnel,
} from '../scripts/model-review/survival/shrapnel.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'

const dt = 1 / 120
const contact = { x: 0, z: 0, dx: 1, dz: 0, slope: 0, side: 0 }

test('armor breaks at the contact in a repeatable, aim-relative fan', () => {
  const hit = { ...contact, x: 53, z: -2 }
  const y = terrain(hit) + 1.3
  const pieces = spawnShrapnel(hit, y)
  assert.deepEqual(pieces, spawnShrapnel(hit, y))
  assert.ok(pieces.length >= 4 && pieces.length <= 7)
  assert.deepEqual(
    new Set(pieces.map((p) => p.shape)),
    new Set(['shell', 'plate', 'joint', 'tooth']),
  )
  assert.ok(pieces.every((p) => p.x === hit.x && p.z === hit.z && p.y === y && p.vx > 0))
  assert.ok(pieces.some((p) => p.vz > 3) && pieces.some((p) => p.vz < -3))
  const aimed = spawnShrapnel({ ...hit, dx: 0, dz: -1, slope: 0.6 }, y)
  assert.ok(aimed.every((p, i) => p.vz < 0 && p.vy > pieces[i].vy))
  const field = battlefield()
  for (let i = 0; i < 12; i++) stepShrapnel(pieces, field, dt)
  assert.equal(new Set(pieces.map((p) => [p.x, p.y, p.z].join())).size, pieces.length)
})

test('a ground-level strike lets rising fragments clear the terrain', () => {
  const pieces = spawnShrapnel(contact, 0)
  stepShrapnel(pieces, battlefield(), dt, assert.fail)
  assert.ok(pieces.every((p) => p.y > 0 && p.vy > 0 && !p.settled))
})

test('first heavy impacts signal once, rebound, rest on the incline and expire', () => {
  const hit = { ...contact, x: 53 }
  const pieces = spawnShrapnel(hit, terrain(hit) + 1.6)
  const field = battlefield()
  const impacts = []
  for (let i = 0; i < 240; i++) {
    stepShrapnel(pieces, field, dt, (p, speed) => {
      assert.ok(speed >= 2 && p.vy > 0 && p.vy < speed)
      impacts.push(p.shape)
    })
    for (const p of pieces) assert.ok(p.y >= terrain(p))
  }
  assert.deepEqual(impacts.sort(), ['plate', 'shell'])
  assert.ok(pieces.length && pieces.every((p) => p.settled && !p.vx && !p.vy && !p.vz))
  for (const p of pieces) {
    assert.ok(p.y - terrain(p) < p.scale / 2)
    assert.ok(Math.hypot(p.pitch, p.roll) > 0.15)
  }
  const frozen = structuredClone(pieces)
  stepShrapnel(pieces, { trace: assert.fail }, dt)
  for (const p of frozen) p.age += dt
  assert.deepEqual(pieces, frozen)
  for (let i = 0; i <= 120 * shardLifetime; i++) stepShrapnel(pieces, field, dt)
  assert.equal(pieces.length, 0)
})

test('a sealed vault and adjacent wall deflect fragments, a breached door passes them', () => {
  const field = battlefield()
  const gate = gates[0]
  function launch(offset) {
    const hit = { ...contact, x: gate.x + offset, z: gate.z + 1.4, dx: 0, dz: -1 }
    const pieces = spawnShrapnel(hit, terrain(hit) + 1.5)
    for (let i = 0; i < 36; i++) stepShrapnel(pieces, field, dt)
    return pieces
  }
  const blocked = (p) => p.z >= gate.z + gate.d / 2 + p.scale / 2 && p.vz > 0
  assert.ok(launch(0).every(blocked))
  assert.ok(field.breach(gate.secret))
  assert.ok(launch(0).some((p) => p.z < gate.z - gate.d / 2))
  assert.ok(launch(5).every(blocked))
})
