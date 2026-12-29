import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance } from '../scripts/model-review/house/map.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { hint, pick } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'
import { ticks } from './encore-route.mjs'

export { ticks }

export function explore() {
  const options = { seed: 123, starter: 'driver', difficulty: 'loud' }
  const run = createRun(options)
  const g = newGame('jaw', run)
  const gate = gates.find((b) => b.zone === 1)
  const box = run.cases.find((b) => b.zone === gate.zone && b.hidden)
  const amp = run.amps.find((a) => a.zone === gate.zone)
  const frames = [],
    rewards = [],
    marks = {}
  const forward = { forward: 1, sprint: true }
  const back = { forward: -1, sprint: true }
  const emit = () => {}
  let chargeTicks = 0

  function advance(input) {
    frames.push(input)
    const controls = { ...neutral, ...input }
    for (let i = 0; i < ticks && !run.offer; i++) {
      if ((controls.use || amp.active) && !amp.done) chargeTicks++
      step(g, controls, 1 / 120, emit)
      controls.use = controls.dodge = false
      assert.equal(g.result, 'playing', 'Died at ' + g.time)
    }
    for (let n = 0; run.offer; n++) {
      assert.ok(n < 10, 'Reward queue did not clear')
      const { cards, type } = run.offer
      if (type !== 'level') marks[type + 'Draft'] = frames.length
      const card =
        ['coil', 'napalm', 'plate', 'driver', 'encore'].find((k) => cards.includes(k)) ?? cards[0]
      const index = cards.indexOf(card)
      frames.push({ pick: index, card })
      assert.ok(pick(g, index, emit))
      rewards.push({ type, card })
    }
  }
  function until(name, reached, input) {
    for (let i = 0; i < 180 && !reached(); i++)
      advance(typeof input === 'function' ? input() : input)
    assert.ok(reached(), name + ' stalled at ' + JSON.stringify(g.player))
    marks[name] = frames.length
  }

  const p = g.player
  until('pit', () => p.z <= -27, forward)
  until('pass', () => p.x <= -23, { ...forward, side: -1 })
  until('approach', () => p.z <= -91, forward)
  until('aligned', () => p.x <= gate.x - 3, { side: -1 })
  until('entry', () => p.z <= -98, forward)
  until('pastAmp', () => p.z <= amp.z - 3, forward)
  until('aim', () => p.x >= gate.x, { side: 1 })
  until('door', () => distance(p, gate) < 1.3, forward)
  advance(forward)
  assert.ok(run.field.solid(gate) && !box.opened)
  assert.match(hint(g), /Q/)
  advance({ forward: 1, dodge: true })
  assert.ok(!run.field.solid(gate))
  marks.breach = frames.length
  until('vault', () => box.opened, forward)
  assert.equal(run.hidden, 1)
  until('console', () => distance(p, amp) < 2, back)
  assert.match(hint(g), /E/)
  assert.ok(!amp.active)
  advance({ use: true })
  assert.ok(amp.active)
  let side = 1
  until(
    'charged',
    () => amp.done,
    () => {
      assert.ok(distance(p, amp) <= 8)
      if (Math.abs(p.x - amp.x) > 5) side = Math.sign(amp.x - p.x)
      return { side, sprint: true, dodge: !g.motion.recharge }
    },
  )
  assert.equal(chargeTicks, 10 * 120)
  until(
    'center',
    () => Math.abs(p.x - (amp.x - 3)) < 0.5 && !g.motion.dash,
    () => ({ side: Math.sign(amp.x - 3 - p.x) }),
  )
  until('outside', () => p.z >= -92, back)
  until('return', () => p.x >= -23, { side: 1 })
  until('escape', () => run.district === 0, back)
  assert.deepEqual(
    rewards.filter((r) => r.type !== 'level').map((r) => r.type),
    ['vault', 'amp'],
  )
  for (const { card } of rewards) assert.ok(run.relics.has(card) || run.rank[card] > 0, card)
  assert.ok(run.circuits.has(gate.zone))
  assert.ok(run.bank >= 5 + 24 + 30)
  const stats = { ...options, hp: g.hp, seconds: g.time, kills: run.kills, bank: run.bank, rewards }
  return { frames, stats, marks }
}

if (import.meta.main) {
  test('Dash into the Cinder Works vault, charge the amp and return to the Pit', () => {
    assert.deepEqual(explore(), explore())
  })
}
