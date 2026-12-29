import assert from 'node:assert/strict'
import { test } from 'node:test'
import { move, ray, useField } from '../scripts/model-review/house/map.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { battlefield } from '../scripts/model-review/survival/field.ts'
import {
  extent,
  local,
  roadPoint,
  terrain,
  terrainHit,
} from '../scripts/model-review/survival/land.ts'

test('Following each marked road takes the suit through both doors and past live drums', () => {
  const field = battlefield()
  useField(field)
  try {
    for (let zone = 1; zone <= 4; zone++) {
      for (const dir of [1, -1]) {
        const inner = 40,
          outer = extent - 2
        const start = dir > 0 ? inner : outer
        const p = roadPoint(zone, start)
        for (let i = 1; i <= (outer - inner) * 8; i++) {
          const out = start + (dir * i) / 8
          const next = roadPoint(zone, out)
          move(p, next.x - p.x, next.z - p.z, suit.radius, true)
          assert.ok(
            Math.hypot(next.x - p.x, next.z - p.z) < 1e-6,
            `District ${zone}, ${out} m: blocked on the painted line`,
          )
          assert.ok(field.open(p, suit.radius * 2), `District ${zone}, ${out} m: no room to dodge`)
        }
      }
    }
  } finally {
    useField()
  }
})

test('Ground impacts stop at the edge of the festival floor', () => {
  const p = { x: 159, z: 0 }
  assert.equal(terrainHit(p, 1, 0, 7.74, -0.5, 65), 65)
  assert.equal(terrainHit(p, 1, 0, 7.5, -2.5, 65), 1)
  assert.equal(terrainHit(p, 1, 0, 7.5, -5, 65), 0.5)
  assert.equal(terrainHit(p, 0.6, 0.8, 7.74, -0.5, 65), 65)
})

test('Shots strike the local backstop or clear it on all four sides', () => {
  const field = battlefield()
  useField(field)
  try {
    assert.equal(ray({ x: 159, z: 0 }, 1, 0, true, 0, 7.74, -0.5), 1)
    for (let zone = 1; zone <= 4; zone++) {
      const dir = local(zone, 0, 1)
      for (let cross = -extent + 4; cross < extent; cross += 8) {
        const p = local(zone, cross, extent - 1)
        const y = terrain(p)
        assert.equal(ray(p, dir.x, dir.z, true, 0, y + 2.74), 1)
        assert.equal(ray(p, dir.x, dir.z, true, 0, y + 3.5, -0.1), 65)
      }
    }
  } finally {
    useField()
  }
})

test('Backstop panels stay level on slopes and allow sliding across their seams', () => {
  const field = battlefield()
  const p = { x: 159, z: -49 }
  const base = terrain({ x: 160, z: -52 })
  assert.equal(field.trace(p, 1, 0, 65, 0, base + 2.8), 1)
  assert.equal(field.trace(p, 1, 0, 65, 0, base + 2.95), 65)
  assert.equal(field.trace({ x: 159, z: -48 }, 1, 0, 65, 0, base + 2.8), 1)
  useField(field)
  try {
    for (let i = 0; i < 80; i++) move(p, 0.125, 0.125, 0.5, true)
    assert.deepEqual(p, { x: 159.5, z: -39 })
  } finally {
    useField()
  }
})
