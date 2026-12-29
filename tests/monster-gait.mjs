import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hinge, tread } from '../scripts/model-review/survival/gait.ts'

test('A supporting foot stays planted and clears the floor on the recovery arc', () => {
  for (const rate of [30, 60, 144]) {
    const length = 2.18,
      duty = 0.41,
      pace = 5.8
    let height = 0
    for (let i = 0; i < rate * 4; i++) {
      const distance = (i / rate) * pace,
        step = tread(distance, length, duty, 0.29)
      const phase = distance % length
      if (phase < length * duty) {
        assert.ok(Math.abs(phase + step.reach - duty * length * 0.5) < 1e-10)
        assert.equal(step.lift, 0)
      }
      height = Math.max(height, step.lift)
    }
    assert.ok(height > 0.28)
  }
})
test('Left and right hocks solve reachable contacts without flipping the toe', () => {
  for (const sign of [-1, 1]) {
    const upper = { y: -0.39, z: 0.19 * sign },
      lower = { y: -0.48, z: -0.41 * sign }
    const move = hinge(upper, lower)
    for (const height of [-0.02, 0.08, 0.23]) {
      for (const reach of [-0.23, 0, 0.19]) {
        const { a, b, foot } = move(height, reach)
        const turn = (p, t) => [
          p.y * Math.cos(t) - p.z * Math.sin(t),
          p.y * Math.sin(t) + p.z * Math.cos(t),
        ]
        const [y, z] = turn(upper, a),
          [y2, z2] = turn(lower, a + b)
        assert.ok(Math.abs(y + y2 - upper.y - lower.y - height) < 1e-6)
        assert.ok(Math.abs(z + z2 - upper.z - lower.z - reach) < 1e-6)
        assert.equal(a + b + foot, 0)
      }
    }
    assert.ok(Number.isFinite(move(-10, 80).a))
  }
})
