import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'

function duel() {
  const g = newGame('jaw')
  g.foes = [g.foes[0]]
  g.foes[0].z = 23.8
  const events = []
  function run(n, input = {}) {
    for (let j = 0; j < n; j++) step(g, { ...neutral, ...input }, 1 / 120, (e) => events.push(e))
  }
  return { g, run, events }
}
test('standing level shot clears a Razor, bash still reaches its chest', () => {
  const { g, run } = duel()
  g.pitch = 0
  run(1, { fire: true })
  assert.equal(g.foes[0].hp, 100)
  run(60)
  g.foes[0].z = 25
  run(1, { melee: true })
  assert.equal(g.foes[0].hp, 55)
})
test('sidestep breaks the committed line while standing takes a hit', () => {
  for (const evade of [true, false]) {
    const { g, run, events } = duel()
    run(1)
    assert.ok(events.includes('windup'))
    if (evade) run(1, { dodge: true, side: 1 })
    run(75)
    assert.equal(g.hp, evade ? 100 : 78)
    assert.ok(g.foes[0].z > 24.8)
    assert.ok(g.foes[0].recovery > 0)
  }
})
test('burst is bounded, grounded, collision limited and cannot chain', () => {
  for (const jump of [false, true]) {
    const { g, run, events } = duel()
    g.foes = []
    run(1, { jump })
    run(26, { dodge: true, side: 1 })
    assert.equal(events.filter((x) => x === 'dash').length, jump ? 0 : 1)
    assert.ok(jump ? g.player.x < 1.4 : g.player.x > 2.6 && g.player.x <= 3.6)
    run(100)
    assert.equal(events.filter((x) => x === 'land').length, jump ? 1 : 0)
  }
})
test('during a missed swing the exposed face moves beyond the hips', () => {
  function shoot(x, y, z) {
    const { g, run } = duel()
    g.player.x = 2.95
    g.player.z = 26.76
    const f = g.foes[0]
    f.z = 25.23
    f.arm = 1
    f.recovery = 0.65
    g.yaw = Math.atan2(x - g.player.x, g.player.z - z)
    g.pitch = Math.atan2(y - g.y, Math.hypot(x - g.player.x, g.player.z - z))
    run(1, { fire: true })
    return f.hp
  }
  assert.equal(shoot(-0.31, 1.52, 26.01), -28, 'hit the exposed skull')
  assert.equal(shoot(0, 1.94, 25.23), 100, 'clear the lowered shoulder')
  assert.equal(shoot(0, 1.17, 25.23), 40, 'body damage stays distinct')
})
test('shot cancels windup before contact', () => {
  const { g, run, events } = duel()
  run(20)
  g.pitch = Math.atan2(1.4 - g.y, 3.2)
  run(1, { fire: true })
  run(50)
  assert.ok(events.includes('blood'))
  assert.equal(g.hp, 100)
  assert.ok(g.foes[0].z < 23.8)
})
test('rush drives the Razor into cover after the suit has planted', () => {
  const { g, run, events } = duel()
  g.player.z = 11.4
  const foe = g.foes[0]
  foe.z = 7.7
  run(1, { dodge: true })
  run(70)
  assert.ok(events.includes('ram') && events.includes('slam'))
  assert.ok(events.indexOf('plant') < events.indexOf('slam'))
  assert.equal(foe.hp, 0)
  assert.equal(events.filter((x) => x === 'gib').length, 1)
  run(82)
  assert.equal(events.filter((x) => x === 'fall').length, 1)
})
test('a rush in open space staggers once and cannot hit through a barricade', () => {
  for (const cover of [false, true]) {
    const { g, run, events } = duel()
    const f = g.foes[0]
    if (cover) {
      g.player.z = 6.3
      f.z = 3.72
    }
    run(1, { dodge: true })
    run(33)
    assert.equal(f.hp, cover ? 100 : 55)
    assert.equal(events.filter((e) => e === 'ram').length, cover ? 0 : 1)
    assert.equal(g.hp, 100)
  }
})
test('a Razor already against the barrier falls back into the lane', () => {
  const { g, run, events } = duel()
  g.yaw = Math.PI
  g.player.z = 2.2
  const f = g.foes[0]
  f.angle = Math.PI
  f.z = 3.75
  run(1, { dodge: true })
  run(80)
  assert.ok(events.includes('slam'))
  assert.equal(f.hp, 0)
  assert.ok(
    Math.cos(f.angle + f.knock) < -0.9,
    'Wall slam must redirect the fall away from the closed gate',
  )
})
test('power armor can slide at speed, settle low, then stand and jump', () => {
  const { g, run, events } = duel()
  g.foes = []
  run(36, { forward: 1, sprint: true })
  run(60, { crouch: true, forward: 1 })
  assert.equal(events.filter((e) => e === 'slide').length, 1)
  assert.equal(g.motion.slide, 0)
  assert.equal(g.y, 1.94)
  run(30)
  assert.equal(g.y, 2.74)
  run(1, { jump: true })
  run(16)
  assert.ok(g.feet > 0)
  run(80)
  assert.equal(g.feet, 0)
  assert.equal(events.filter((e) => e === 'land').length, 1)
})
test('a diagonal burst goes the same distance and cannot repeat on cooldown', () => {
  const moves = []
  for (const side of [0, 1]) {
    const { g, run, events } = duel()
    g.foes = []
    run(1, { dodge: true, side, forward: 1 })
    run(23)
    moves.push(Math.hypot(g.player.x, 27 - g.player.z))
    assert.ok(!g.motion.dash)
    run(1, { dodge: true })
    assert.equal(events.filter((x) => x === 'dash').length, 1)
    run(140)
    run(1, { dodge: true })
    assert.equal(events.filter((x) => x === 'dash').length, 2)
  }
  assert.ok(Math.abs(moves[0] - moves[1]) < 1e-5 && Math.abs(moves[0] - 2.96) < 1e-5)
})
