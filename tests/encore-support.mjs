import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { bladePoint, support } from '../scripts/model-review/survival/weapons.ts'

const dt = 1 / 120
const none = () => {}
function ready(starter) {
  const g = newGame('jaw', createRun({ starter }))
  g.run.rank.napalm = 1
  g.run.cooldown[starter] = g.run.cooldown.napalm = 0
  return g
}

test('Aftershock fires once per rush, even with repeated taps before the suit recharges', () => {
  const g = newGame('jaw', createRun({ starter: 'quake', seed: 123 }))
  g.run.rank.quake = 4
  g.run.cooldown.quake = 2
  const kiln = g.foes.find((f) => f.kind === 'kiln')
  Object.assign(kiln, { live: true, x: 5, z: 27, hp: 350, max: 350 })
  const cues = []
  function tick(dodge) {
    step(g, { ...neutral, dodge }, dt, (cue) => {
      if (cue === 'dash' || cue === 'pulse') cues.push(cue)
    })
  }
  for (let i = 0; i < 20; i++) tick(i === 0 || i === 10)
  assert.deepEqual(cues, ['dash', 'pulse'])
  assert.equal(kiln.hp, 223)
  for (let i = 20; i < 145; i++) tick(i === 80)
  assert.deepEqual(cues, ['dash', 'pulse'])
  tick(true)
  assert.deepEqual(cues, ['dash', 'pulse', 'dash', 'pulse'])
  assert.equal(kiln.hp, 96)
})

test('Meat Grinder keeps both rings moving smoothly and cuts a target as the inner ring completes a turn', () => {
  const g = newGame('jaw', createRun({ starter: 'saw' }))
  g.run.rank.saw = 4
  g.run.angle = Math.PI * 2 - 0.015
  const blades = () => Array.from({ length: 6 }, (_, i) => bladePoint(g, i, 3, i >= 3))
  const before = blades()
  const foe = Object.assign(g.foes[0], { live: true, hp: 20, x: 4.96, z: 28.89 })
  support(g, dt, none)
  for (const [i, p] of blades().entries()) {
    const prev = before[i]
    const moved = Math.hypot(p.x - prev.x, p.z - prev.z)
    assert.ok(Math.abs(moved - (i < 3 ? 0.098 : 0.129)) < 0.001, `blade ${i} moved ${moved} m`)
  }
  assert.equal(foe.hp, 0)
})

test('Stage Pyro retargets a living enemy when Stud Driver kills the first candidate', () => {
  const g = ready('driver')
  const victim = Object.assign(g.foes[0], { live: true, hp: 10, x: 0, z: 30 })
  Object.assign(g.foes[1], { live: true, hp: 45, x: 0, z: 19 })
  support(g, dt, none)
  assert.equal(victim.hp, 0)
  assert.deepEqual(
    g.run.dangers.map((d) => [d.kind, d.x, d.z]),
    [['fire', 0, 19]],
  )
})

test('Stage Pyro waits when Live Wire kills the only exposed target and fires once cover clears', () => {
  const g = ready('coil')
  g.player = { x: -13, z: -20 }
  const victim = Object.assign(g.foes[0], { live: true, hp: 10, x: -13, z: -22 })
  const hidden = Object.assign(g.foes[1], { live: true, hp: 45, x: -13, z: -34 })
  assert.ok(!g.run.field.sight(g.player, hidden))
  const events = []
  support(g, dt, (e) => events.push(e))
  assert.equal(victim.hp, 0)
  assert.equal(hidden.hp, 45)
  assert.ok(!events.includes('bolt'))
  assert.equal(g.run.dangers.length, 0)
  hidden.z = -22
  for (let i = 0; i < 24; i++) support(g, dt, none)
  assert.deepEqual(
    g.run.dangers.map((d) => [d.kind, d.x, d.z]),
    [['fire', -13, -22]],
  )
})

test('A support kill on the Press leaves no new fire in the finale even with surviving enemies', () => {
  const g = ready('driver')
  g.run.boss = true
  Object.assign(g.foes.at(-1), { live: true, hp: 10, x: 0, z: 30 })
  Object.assign(g.foes[0], { live: true, hp: 45, x: 0, z: 19 })
  support(g, dt, none)
  assert.ok(g.run.bossDown)
  assert.equal(g.run.dangers.length, 0)
})
