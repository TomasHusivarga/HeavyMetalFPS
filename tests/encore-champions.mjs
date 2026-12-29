import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance } from '../scripts/model-review/house/map.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { sideStages } from '../scripts/model-review/survival/b-sides.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { hazards } from '../scripts/model-review/survival/hazards.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

const quiet = () => {}
function opening(id) {
  const site = sideStages.find((s) => s.id === id)
  const g = newGame('jaw', createRun())
  g.player = { x: site.x, z: site.z }
  g.y = terrain(site) + 2.74
  g.yaw = Math.atan2(site.deck.x - site.x, site.z - site.deck.z)
  Object.assign(g.run, { pack: 1, spawnTimer: 30 })
  g.run.cooldown.driver = 30
  const tick = (input = {}) => step(g, { ...neutral, ...input }, 1 / 120, quiet)
  tick({ use: true })
  const f = g.foes.find((o) => o.live && o.variant === id)
  assert.ok(f)
  for (let i = 0; i < 330 && !f.charge; i++) tick()
  assert.equal(f.attack, id === 'hammer' ? 'smash' : 'split')
  assert.ok(f.charge > 1)
  return { g, f, tick }
}
function release({ g, f, tick }) {
  for (let i = 0; i < 200 && f.charge; i++) tick()
  assert.ok(f.recovery > 1)
  return g.run.dangers.filter((d) => d.owner === f.id)
}

test('Drop Hammer commits to a single jumpable ring, with a safe edge and credit after death', () => {
  for (const counter of ['still', 'jump', 'far', 'behind cover']) {
    const state = opening('hammer'),
      { g, f, tick } = state
    const waves = release(state)
    assert.equal(waves.length, 1)
    const wave = waves[0]
    assert.equal(wave.kind, 'wave')
    if (counter === 'far') g.player.z += 6
    if (counter === 'behind cover') g.player = { x: -100, z: -114 }
    if (counter === 'still') {
      g.hp = 1
      hit(g, f, 3000, 'gun', quiet)
    }
    while (wave.radius < distance(g.player, wave) - 3 && wave.age < wave.life)
      hazards(g, 1 / 120, quiet)
    if (counter === 'jump') tick({ jump: true })
    for (let i = 0; i < 100; i++) tick()
    if (counter === 'still') {
      assert.equal(g.result, 'dead')
      assert.equal(g.run.killingBlow, 'Drop Hammer')
    } else assert.equal(g.hp, 100, counter)
  }
})
test('Split Rail locks two parallel lanes at windup, then breaks a stationary guard with a center volley', () => {
  for (const side of [-1, 0, 1]) {
    const state = opening('split'),
      { g, f, tick } = state
    const aim = f.angle
    for (let i = 0; i < 45; i++) tick({ side })
    assert.equal(f.angle, aim)
    if (side) {
      g.player.x = 130 + side * 1.85 * Math.cos(aim)
      g.player.z = 128 - side * 1.85 * Math.sin(aim)
      g.motion.velocity.x = g.motion.velocity.z = 0
    }
    const bolts = release(state)
    assert.equal(bolts.length, 2)
    assert.equal(bolts[0].vx, bolts[1].vx)
    assert.equal(bolts[0].vz, bolts[1].vz)
    assert.ok(Math.abs(distance(bolts[0], bolts[1]) - 3.7) < 1e-5)
    for (let i = 0; i < 121; i++) tick()
    assert.equal(g.hp, side ? 82 : 100)
    if (!side) {
      for (let i = 0; i < 210 && !f.charge; i++) tick()
      assert.equal(f.attack, 'spit')
      const fan = release(state)
      assert.equal(fan.length, 5)
      for (let i = 0; i < 280; i++) tick()
      assert.ok(g.hp < 100, 'Holding still should only beat the two rails')
    }
  }
})
test('An armored windup holds its line against bullets but a Rush or bash cancels the strike', () => {
  for (const site of sideStages)
    for (const source of ['bash', 'rush']) {
      const state = opening(site.id),
        { g, f, tick } = state
      hit(g, f, 90, 'gun', quiet)
      for (let i = 0; i < 30; i++) tick()
      assert.ok(f.charge > 0)
      assert.ok(distance(f, site.deck) < 0.001)
      hit(g, f, 60, source, quiet)
      assert.equal(f.charge, 0)
      assert.ok(f.stun > 0)
      for (let i = 0; i < 120; i++) tick()
      assert.ok(!g.run.dangers.length)
      assert.equal(g.hp, 100)
    }
})
