import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { collect, drop, pick, reroll } from '../scripts/model-review/survival/rewards.ts'
import { createRun, xpCost } from '../scripts/model-review/survival/run.ts'
import { altars, gates } from '../scripts/model-review/survival/venues.ts'

const dt = 1 / 120
const contactDepth = (gate) => Math.min(gate.w, gate.d) / 2 + suit.radius
function rush(gate, depth, offset, angle) {
  const g = newGame('jaw', createRun()),
    events = []
  Object.assign(g.run, { pack: 2, spawnTimer: 1000, nextElite: 1000 })
  const altar = altars[gate.secret]
  const yaw = Math.atan2(gate.x - altar.x, altar.z - gate.z)
  g.player = {
    x: gate.x - depth * Math.sin(yaw) + offset * Math.cos(yaw),
    z: gate.z + depth * Math.cos(yaw) + offset * Math.sin(yaw),
  }
  g.yaw = yaw + angle
  const origin = { ...g.player }
  for (let frame = 0; frame < Math.round(suit.burst / dt); frame++) {
    step(g, { ...neutral, dodge: frame === 0, forward: 1 }, dt, (event) => {
      if (event === 'slam') events.push({ ...g.player })
    })
  }
  return { origin, events, broken: g.run.field.broken.has(gate.secret) }
}

test('Rushing past each vault or away from its face leaves it sealed', () => {
  for (const gate of gates) {
    const pass = rush(gate, 2, -1, Math.PI / 2)
    if (gate.secret === 0) assert.deepEqual(pass.origin, { x: -32, z: -119.5 })
    assert.equal(pass.broken, false)
    assert.deepEqual(pass.events, [])
    assert.equal(rush(gate, contactDepth(gate), -1, Math.PI / 2).broken, false)
    assert.equal(rush(gate, contactDepth(gate), 0, Math.PI).broken, false)
    assert.equal(rush(gate, 2, 2.7, 0).broken, false)
  }
})

test('A rush must make contact by the last dash step, and aiming alone cannot breach', () => {
  for (const gate of gates) {
    const g = newGame('jaw', createRun()),
      altar = altars[gate.secret]
    g.yaw = Math.atan2(gate.x - altar.x, altar.z - gate.z)
    g.player = {
      x: gate.x - contactDepth(gate) * Math.sin(g.yaw),
      z: gate.z + contactDepth(gate) * Math.cos(g.yaw),
    }
    step(g, { ...neutral, aim: true }, dt, () => {})
    assert.equal(g.run.field.broken.size, 0)
    assert.ok(rush(gate, 3.98, 0, 0).broken)
    assert.equal(rush(gate, 4.02, 0, 0).broken, false)
  }
})

test('Diagonal rushes break each vault exactly once at the armor contact plane', () => {
  for (const gate of gates) {
    const hit = rush(gate, 2, -1, Math.PI / 4)
    assert.ok(hit.broken)
    assert.equal(hit.events.length, 1)
    const axis = gate.w < gate.d ? 'x' : 'z'
    assert.ok(Math.abs(Math.abs(hit.events[0][axis] - gate[axis]) - contactDepth(gate)) < 1e-8)
  }
})

for (const first of ['amp', 'treasure', 'level']) {
  test(`Each XP choice after ${first} sounds once when presented, even across rerolls`, () => {
    const g = newGame('jaw', createRun()),
      r = g.run,
      events = []
    const emit = (event) => events.push(event)
    const ranks = () => events.filter((event) => event === 'rank').length
    if (first === 'amp') {
      const amp = r.amps[0]
      Object.assign(amp, { active: true, charge: 1 - dt / 10 })
      g.player = { x: amp.x, z: amp.z }
    } else if (first === 'treasure') {
      const box = r.cases.find((box) => !box.hidden)
      g.player = { x: box.x, z: box.z }
    }
    drop(r, g.player, 'xp', xpCost(1) + xpCost(2))
    collect(g, false, dt, emit)
    assert.equal(r.drops.length, 0)
    assert.equal(r.offer.type, first)
    if (first !== 'level') {
      assert.equal(ranks(), 0)
      assert.equal(events.filter((event) => event === 'reward').length, 1)
      assert.ok(pick(g, 0, emit))
    }
    for (let n = 1; n <= 2; n++) {
      assert.equal(r.offer.type, 'level')
      assert.equal(r.offer.next, n === 1)
      assert.equal(ranks(), n)
      assert.ok(reroll(r))
      assert.ok(!pick(g, 10, emit))
      assert.equal(ranks(), n)
      assert.ok(pick(g, 0, emit))
    }
    assert.equal(r.offer, null)
    assert.equal(ranks(), 2)
  })
}
