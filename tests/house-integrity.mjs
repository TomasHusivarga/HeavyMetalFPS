import assert from 'node:assert/strict'
import { test } from 'node:test'
import { move, point, ray, walls } from '../scripts/model-review/house/map.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'

test('gantry carries a walking player over both slopes and back without a jump', () => {
  const g = newGame()
  g.foes = []
  g.player = point(13, 12)
  const heights = []
  for (const forward of [1, -1]) {
    for (let i = 0; i < 450; i++) {
      step(g, { ...neutral, forward }, 1 / 120, () => {})
      heights.push(g.y)
      assert.equal(g.feet, 0)
    }
    assert.equal(g.y, 2.74)
  }
  assert.ok(Math.abs(g.player.z - 12) < 0.001)
  assert.ok(Math.abs(Math.max(...heights) - 4.84) < 0.001)
  assert.ok(heights.every((y, i) => !i || Math.abs(y - heights[i - 1]) < 0.018))
  assert.ok(g.items.some((i) => i.kind === 'shells' && i.taken))
})
test('gantry blocks low shots, allows shots across its edge and counts target height', () => {
  assert.equal(ray(point(7, 0), 1, 0, false, 0, 1.64, 0), 3)
  assert.ok(ray(point(13, 0), -1, 0, false, 0, 3.74, -0.21) > 10)
  const g = newGame('jaw')
  g.foes = [g.foes[0]]
  g.player = point(13, 0)
  Object.assign(g.foes[0], point(3, 0))
  g.yaw = -Math.PI / 2
  g.pitch = Math.atan(-0.32)
  step(g, { ...neutral, fire: true }, 1 / 120, () => {})
  assert.ok(g.foes[0].hp < 100 && g.foes[0].hp > 0)
})
test('descending fire meets the top of solid cover', () => {
  const d = ray(point(0, 8), 0, -1, false, 0, 2.05, -0.2)
  assert.ok(Math.abs(d - 3) < 1e-6, String(d))
})
test('unobstructed head shot above the closed central shutter', () => {
  const g = newGame('jaw')
  g.player = point(0, 8)
  g.foes = [g.foes[0]]
  Object.assign(g.foes[0], point(0, 2))
  g.pitch = Math.atan2(1.97 - g.y, 6)
  step(g, { ...neutral, fire: true }, 1 / 120, () => {})
  assert.ok(g.foes[0].hp <= 0)
})
test('boarding requires grounded feet and works on the marked sides', () => {
  for (const [x, jump, expected] of [
    [0, true, false],
    [3.1, false, true],
    [4.3, false, false],
  ]) {
    const g = newGame()
    g.power = true
    g.foes = []
    g.player = point(x, -13.7)
    step(g, { ...neutral, use: true, jump }, 1 / 120, () => {})
    assert.equal(!!g.exit, expected)
  }
})
test('bridge edges and both barricade approaches allow retreat', () => {
  for (const power of [false, true]) {
    for (const sign of [-1, 1]) {
      const p = point(0, 27)
      for (let i = 0; i < 240; i++)
        move(p, sign * (8.7 / 120 / Math.SQRT2), 8.7 / 120 / Math.SQRT2, 0.4, power)
      assert.ok(Math.abs(p.x - sign * 3.6) < 1e-5 && Math.abs(p.z - 29.6) < 1e-5)
      for (let i = 0; i < 370; i++) move(p, 0, -(8.7 / 120 / Math.SQRT2), 0.4, power)
      assert.ok(p.z < 12)
      for (let i = 0; i < 120; i++) move(p, 0, -8.7 / 120, 0.4, power)
      assert.ok(p.z >= 6.15 - 1e-6)
    }
  }
})

test('sliding along all reachable block faces stays within the requested displacement', () => {
  for (const power of [false, true])
    for (const radius of [0.4, 0.5, suit.radius]) {
      const blocks = walls(power)
      for (const block of blocks)
        for (const axis of ['x', 'z'])
          for (const sign of [-1, 1]) checkFace(block, axis, sign, radius, power)
    }
})
function checkFace(block, axis, sign, radius, power) {
  const blocks = walls(power)
  const across = axis === 'x' ? 'z' : 'x'
  const half = axis === 'x' ? block.w / 2 : block.d / 2
  const length = axis === 'x' ? block.d : block.w
  for (let i = 0; i <= Math.ceil(length * 5); i++) {
    const p = point(block.x, block.z)
    p[axis] += sign * (half + radius)
    p[across] += i / 5 - length / 2
    if (Math.abs(p.x) > 16 || p.z < -19 || p.z > 30 || (p.z > 19 && Math.abs(p.x) > 4)) continue
    const inside = (q) =>
      blocks.some(
        (b) =>
          Math.abs(q.x - b.x) < b.w / 2 + radius - 1e-8 &&
          Math.abs(q.z - b.z) < b.d / 2 + radius - 1e-8,
      )
    if (inside(p)) continue
    for (const delta of [-0.0725, 0.0725]) {
      const q = { ...p }
      move(
        q,
        axis === 'x' ? -sign * 0.04 : delta,
        axis === 'z' ? -sign * 0.04 : delta,
        radius,
        power,
      )
      assert.ok(
        !inside(q) &&
          Math.abs(q[axis] - p[axis]) < 1e-7 &&
          Math.abs(q[across] - p[across]) <= 0.072501,
        JSON.stringify({ p, q, radius, power }),
      )
    }
  }
}
