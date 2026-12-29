import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance } from '../scripts/model-review/house/map.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { radiansPerPixel } from '../scripts/model-review/look.ts'
import { local } from '../scripts/model-review/survival/land.ts'
import { hint, pick } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'
import { ticks } from './encore-route.mjs'

export { ticks }

const options = { seed: 123, starter: 'driver', difficulty: 'loud' }
const priorities = ['coil', 'napalm', 'driver', 'tempo', 'plate', 'encore', 'magnet', 'saw']
const silent = () => {}

function drive(g, input) {
  if (input.pick !== undefined) {
    assert.equal(g.run.offer?.cards[input.pick], input.card)
    assert.ok(pick(g, input.pick, silent))
    return
  }
  assert.ok(!g.run.offer)
  g.yaw += (input.dx ?? 0) * radiansPerPixel
  const controls = { ...neutral, ...input }
  for (let i = 0; i < ticks && !g.run.offer; i++) {
    step(g, controls, 1 / 120, silent)
    controls.use = controls.dodge = false
    assert.equal(g.result, 'playing', `Died at ${g.time}`)
    if (!g.run.field.open(g.player, suit.radius)) assert.fail(JSON.stringify(g.player))
  }
}

function steer(g, goal, look = goal) {
  const bearing = (p) => Math.atan2(p.x - g.player.x, g.player.z - p.z) - g.yaw
  const angle = bearing(look)
  const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
  const dx = Math.max(-96, Math.min(96, Math.round(turn / radiansPerPixel)))
  const dir = bearing(goal) - dx * radiansPerPixel
  return { dx, forward: Math.round(Math.cos(dir)), side: Math.round(Math.sin(dir)), sprint: true }
}

function summary(g) {
  const { run } = g
  return {
    ...options,
    seconds: g.time,
    hp: g.hp,
    kills: run.kills,
    result: g.result,
    auto: Math.round(run.autoDamage),
    bank: run.bank,
    level: run.level,
    circuits: [...run.circuits],
    vaults: run.hidden,
    district: run.district,
    position: { ...g.player },
  }
}

export function tour() {
  const run = createRun(options)
  const g = newGame('jaw', run)
  const start = { ...g.player }
  const frames = [],
    marks = {},
    rewards = []
  function advance(input) {
    frames.push(input)
    drive(g, input)
    for (let i = 0; run.offer; i++) {
      assert.ok(i < 10, 'Reward queue did not clear')
      const { cards, type } = run.offer
      if (type === 'vault' || type === 'amp') {
        marks[`${run.district}-${type}Draft`] = frames.length
        rewards.push(type)
      }
      const card = priorities.find((id) => cards.includes(id)) ?? cards[0]
      const choice = { pick: cards.indexOf(card), card }
      frames.push(choice)
      drive(g, choice)
    }
  }
  function sprint(goal) {
    for (let i = 0; i < 450; i++) {
      if (distance(g.player, goal) < 0.6) return
      advance(steer(g, run.field.course(g.player, goal, suit.radius)))
    }
    assert.fail(`Stalled ${JSON.stringify({ goal, ...summary(g) })}`)
  }
  for (const gate of gates) {
    const zone = gate.zone
    const amp = run.amps.find((a) => a.zone === zone)
    const box = run.cases.find((b) => b.zone === zone && b.hidden)
    const offset = (cross, depth) => {
      const shift = local(zone, cross, depth)
      return { x: amp.x + shift.x, z: amp.z + shift.z }
    }
    sprint(offset(-3, -18))
    marks[`${zone}-entry`] = frames.length
    sprint(offset(-3, 4))
    sprint(offset(0, 7.5))
    assert.ok(run.field.solid(gate) && !box.opened)
    assert.match(hint(g), /Q/)
    advance({ ...steer(g, gate), dodge: true })
    for (let i = 0; i < 3 && run.field.solid(gate); i++) advance(steer(g, gate))
    assert.ok(!run.field.solid(gate), `Failed to breach ${zone}`)
    marks[`${zone}-breach`] = frames.length
    sprint(box)
    assert.ok(box.opened)
    sprint(offset(0, 2.5))
    assert.match(hint(g), /E/)
    const before = g.time
    advance({ use: true })
    assert.ok(amp.active)
    const entrance = offset(0, -18)
    let side = 1
    for (let i = 0; i < 160 && !amp.done; i++) {
      assert.ok(distance(g.player, amp) <= 8)
      const end = offset(side * 5, 2.5)
      if (distance(g.player, end) < 0.6) side *= -1
      advance(steer(g, offset(side * 5, 2.5), entrance))
    }
    assert.ok(amp.done && run.circuits.has(zone))
    assert.equal(Math.round((g.time - before) * 120), 1200)
    sprint(offset(-3, 3))
    sprint(offset(-3, -20))
    marks[`${zone}-outside`] = frames.length
  }
  sprint(start)
  marks.return = frames.length
  assert.equal(run.district, 0)
  assert.equal(run.hidden, 4)
  assert.equal(run.circuits.size, 4)
  assert.deepEqual(rewards, Array(4).fill(['vault', 'amp']).flat())
  assert.ok(run.kills > 0 && run.autoDamage > 0)
  return { frames, stats: summary(g), marks }
}

if (import.meta.main) {
  test('Breach four vaults and charge all amps in one live run, then return to the Pit', () => {
    const { frames, stats } = tour()
    const g = newGame('jaw', createRun(options))
    for (const input of frames) drive(g, input)
    assert.deepEqual(summary(g), stats)
  })
}
