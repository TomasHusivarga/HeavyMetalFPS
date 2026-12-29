import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { altitude, extent } from '../scripts/model-review/survival/land.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { stompSparks } from '../scripts/model-review/survival/stomp-sparks.ts'
import { stageDive } from '../scripts/model-review/survival/weapons.ts'

function landing(x, z) {
  const g = newGame('jaw', createRun())
  g.player = { x, z }
  stageDive(g, () => {})
  const fx = g.run.fx.find((f) => f.kind === 'dive')
  const frame = (time, reduced = false) => {
    const lines = []
    stompSparks(g, { ...fx, time }, reduced, (...line) => lines.push(line))
    return lines
  }
  return { g, fx, frame }
}

test('Stage Dive stays inside cover, terrain and play bounds for the whole burst', () => {
  for (const [x, z] of [
    [0, 0],
    [20, 15],
    [54, 0],
    [44, 44],
    [159, 0],
  ]) {
    const { g, fx, frame } = landing(x, z)
    assert.ok(g.run.field.open(fx, 0.5))
    assert.ok(frame(0.03).length > 0)
    for (let i = 0; i < 50; i++) {
      const lines = frame(i / 120)
      assert.ok(lines.length <= 96)
      for (const [a, y, b, u, v, w] of lines) {
        for (const t of [0, 0.5, 1]) {
          const p = { x: a + (u - a) * t, z: b + (w - b) * t }
          assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) <= extent)
          assert.ok(Math.hypot(p.x - x, p.z - z) <= 8.5)
          assert.ok(g.run.field.sight(fx, p))
          const height = y + (v - y) * t - altitude(p.x, p.z)
          assert.ok(height > 0 && height < 1.4)
        }
      }
    }
    assert.deepEqual(frame(fx.life), [])
  }
})

test('Stage Dive keeps its landing point through turns and leaves only dim static marks in reduced motion', () => {
  const { g, frame } = landing(0, 0)
  const peak = frame(0.14)
  assert.ok(peak.some((line) => line[4] > 1))
  g.player.x += 3
  g.yaw += Math.PI
  assert.deepEqual(frame(0.14), peak)
  const marks = frame(0, true)
  assert.ok(marks.length > 0 && marks.length <= 16)
  assert.ok(marks.every((line) => line[8] <= 0.4))
  const positions = (lines) => lines.map((line) => line.slice(0, 6))
  assert.deepEqual(positions(frame(0.25, true)), positions(marks))
})
