import assert from 'node:assert/strict'
import { test } from 'node:test'
import { battlefield } from '../scripts/model-review/survival/field.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import {
  shardLifetime,
  spawnShrapnel,
  stepShrapnel,
} from '../scripts/model-review/survival/shrapnel.ts'
import { barrels, gates, solids } from '../scripts/model-review/survival/venues.ts'

const dt = 1 / 120
const contact = { x: 0, z: 0, dx: 1, dz: 0, slope: 0, side: 0 }
const crate = solids.find((b) => b.kind === 'crate' && b.x === 11)

function shell(x, y, z, vx, vy, vz) {
  return { ...spawnShrapnel({ ...contact, x, z }, y)[0], vx, vy, vz }
}

test('a high shell clears a case and a low skim keeps moving along its face', () => {
  const field = battlefield()
  const edge = crate.x - crate.w / 2
  const high = shell(edge - 0.25, 2.4, crate.z, 7, 0, 3)
  const low = shell(edge - 0.25, 1, crate.z, 7, 0, 3)
  for (let i = 0; i < 10; i++) stepShrapnel([high, low], field, dt, assert.fail)
  assert.ok(high.x > edge && high.vx === 7 && high.vz === 3)
  assert.ok(low.x < edge - low.scale / 2 && low.vx < 0 && low.vz > 0 && low.z > crate.z)
})

test('skimming the stage front preserves lateral travel', () => {
  const field = battlefield()
  const stage = solids.find((b) => b.kind === 'foundation' && b.zone === 1)
  const face = stage.z + stage.d / 2
  const p = shell(stage.x, stage.y + 1, face + 0.25, -5, 0, -6)
  for (let i = 0; i < 10; i++) stepShrapnel([p], field, dt, assert.fail)
  assert.ok(p.vx < 0 && p.x < stage.x && p.vz > 0 && p.z > face + p.scale / 2)
})

test('a descending shell meets the face or the lid in crossing order within a tick', () => {
  const field = battlefield()
  const edge = crate.x - crate.w / 2
  const top = crate.y + crate.h
  const side = shell(edge - 0.26, top + 0.08, crate.z, 8, -8, 0)
  const lid = shell(edge - 0.22, top + 0.11, crate.z, 8, -8, 0)
  const impacts = []
  stepShrapnel([side, lid], field, dt, (s) => impacts.push(s))
  assert.ok(side.vx < 0 && side.vy < 0)
  assert.ok(lid.vx > 0 && lid.vy > 0 && lid.y > top)
  assert.deepEqual(impacts, [lid])
})

test('a falling shell clatters once and settles on the case lid', () => {
  const field = battlefield()
  const top = crate.y + crate.h
  const p = shell(crate.x, top + 0.5, crate.z, 0, -4, 0)
  const impacts = []
  for (let i = 0; i < 120; i++) {
    stepShrapnel([p], field, dt, (s) => impacts.push(s.y))
    assert.ok(p.y >= top)
  }
  assert.ok(p.settled && p.y > top && p.y < top + p.scale / 2)
  assert.deepEqual(impacts, [p.y])
})

test('a destroyed drum releases resting armor and no longer blocks new pieces', () => {
  const props = { barrels: barrels.map((b) => ({ ...b, lit: true })) }
  const field = battlefield(props)
  const drum = props.barrels[0]
  const p = shell(drum.x, 2, drum.z, 0, -4, 0)
  for (let i = 0; i < 120; i++) stepShrapnel([p], field, dt)
  assert.ok(p.settled && p.y > 1.6)
  drum.lit = false
  const pass = shell(drum.x - 1, 1, drum.z, 7, 0, 0)
  for (let i = 0; i < 24; i++) stepShrapnel([p, pass], field, dt, assert.fail)
  assert.ok(!p.settled && p.y < 1.6 && p.vy < 0)
  assert.ok(pass.x > drum.x && pass.vx > 0)
})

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
