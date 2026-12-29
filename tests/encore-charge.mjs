import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { laneReach } from '../scripts/model-review/survival/lane.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun, duration } from '../scripts/model-review/survival/run.ts'

function charge(hz, blocked, side, kind) {
  const boss = kind === 'press'
  const radius = cast[kind].r
  const gap = boss ? 18 : 10
  const g = newGame('jaw', createRun())
  Object.assign(g.run, { elapsed: boss ? duration : 50, pack: 9, boss, spawnTimer: 30 })
  g.run.cooldown.driver = 16
  const f = g.foes.find((v) => v.kind === kind)
  const [x, z, angle] = blocked ? (boss ? [-32, -30, 0.75] : [-40, -37, 5.6]) : [0, 0, 0]
  const dx = Math.sin(angle),
    dz = Math.cos(angle)
  Object.assign(f, {
    x,
    z,
    hp: cast[kind].health,
    max: cast[kind].health,
    live: true,
    awake: true,
    combo: 0,
  })
  g.player = { x: x + dx * gap, z: z + dz * gap }
  g.yaw = -angle
  const cues = []
  const emit = (event) => cues.push(event)
  step(g, neutral, 1 / hz, emit)
  assert.equal(f.attack, 'charge')
  assert.ok(Math.cos(f.angle - angle) > 1 - 1e-8)
  const limit = g.run.field.trace(f, dx, dz, gap, radius)
  assert.equal(limit < gap, blocked)
  const warning = laneReach(g, f, dx, dz)
  assert.equal(warning < gap, blocked)
  assert.ok(Math.abs(warning - limit - radius - 1.79) < 1e-6)
  const offset = (p) => Math.abs((p.x - x) * dz - (p.z - z) * dx)
  let drift = 0
  for (let frame = 0; frame < 2 * hz && f.charge; frame++) {
    step(g, frame < (boss ? 0.8 : 0.4) * hz ? { ...neutral, side } : neutral, 1 / hz, emit)
    drift = Math.max(drift, offset(f))
    assert.ok(g.run.field.open(f, radius))
  }
  assert.ok(f.recovery > 0)
  if (side) assert.ok(offset(g.player) > radius + 0.72)
  const hit = !blocked && !side
  assert.equal(g.hp, hit ? (boss ? 65 : 74) : 100)
  assert.equal(cues.filter((event) => event === 'miss').length, hit ? 0 : 1)
  assert.ok(drift < 1e-6)
  if (blocked) assert.ok(Math.abs(Math.hypot(f.x - x, f.z - z) - limit) < 1e-6)
}

for (const kind of ['press', 'jaw-heavy']) {
  for (const hz of [30, 60, 120]) {
    test(`${cast[kind].name} stops at cover without sliding into either dodge lane at ${hz} Hz`, () => {
      for (const side of [1, 0, -1]) charge(hz, true, side, kind)
    })
    test(`${cast[kind].name} hits only the centered player on open ground at ${hz} Hz`, () => {
      for (const side of [-1, 0, 1]) charge(hz, false, side, kind)
    })
  }
}
