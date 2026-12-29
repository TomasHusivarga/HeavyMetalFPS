import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance } from '../scripts/model-review/house/map.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { sideStages } from '../scripts/model-review/survival/b-sides.ts'
import { railOffset } from '../scripts/model-review/survival/champion-lanes.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun, duration } from '../scripts/model-review/survival/run.ts'

const dt = 1 / 120
const quiet = () => {}

function firstAttack(site) {
  const g = newGame('jaw', createRun())
  const stage = g.run.stages.find((s) => s.id === site.id)
  g.player = { x: site.x, z: site.z }
  g.y = terrain(site) + suit.eye
  g.yaw = Math.atan2(site.deck.x - site.x, site.z - site.deck.z)
  Object.assign(g.run, { pack: 1, spawnTimer: 30 })
  g.run.cooldown.driver = 30
  const tick = (input = {}) => step(g, { ...neutral, ...input }, dt, quiet)
  tick({ use: true })
  const f = g.foes[stage.slot]
  assert.equal(f.variant, site.id)
  for (let n = 0; n < 330 && !f.charge; n++) tick()
  assert.ok(f.charge > 1)
  return { g, f, stage, tick }
}

test('Split Rail clears the tank when the player ducks behind its north side', () => {
  const g = newGame('jaw', createRun())
  const stage = g.run.stages.find((s) => s.id === 'split')
  g.player = { x: stage.x, z: stage.z }
  g.y = terrain(stage) + suit.eye
  g.yaw = (11 * Math.PI) / 6
  Object.assign(g.run, { pack: 1, spawnTimer: 60 })
  g.run.cooldown.driver = 60
  step(g, { ...neutral, use: true }, dt, quiet)
  const champion = g.foes[stage.slot]
  assert.equal(champion.variant, 'split')
  for (let i = 0; i < 540; i++) step(g, { ...neutral, forward: 1 }, dt, quiet)
  assert.equal(champion.combo, 1)
  assert.ok(!g.run.field.sight(champion, g.player))
  for (let i = 0; i < 15 * 120 && champion.combo < 2; i++) {
    step(g, neutral, dt, quiet)
    assert.ok(g.run.field.open(champion, cast.reliquary.r))
  }
  assert.equal(stage.slot, champion.id)
  assert.equal(champion.combo, 2, 'round the corner and launch the follow-up volley')
  assert.equal(champion.attack, 'spit')
  assert.ok(g.run.field.sight(champion, g.player))
})

for (const site of sideStages) {
  test(site.name + ' can answer a held bash and can be staggered again after the counter', () => {
    const { g, f, tick } = firstAttack(site)
    g.player.x = f.x - Math.sin(g.yaw) * 2.1
    g.player.z = f.z + Math.cos(g.yaw) * 2.1
    g.y = terrain(g.player) + suit.eye
    tick({ melee: true })
    assert.ok(!f.charge && f.stun > 0, 'a clean opening interrupt')
    const hp = f.hp
    for (let n = 0; n < 300; n++) {
      g.yaw = Math.atan2(f.x - g.player.x, g.player.z - f.z)
      tick({ melee: true, forward: distance(g.player, f) > 2 ? 1 : 0 })
    }
    assert.ok(f.hp < hp - 180, 'bracing never blocks damage')
    assert.ok(g.hp < 100, 'the second move must connect when the player camps in front')
    for (let n = 0; n < 390 && !f.charge; n++) tick()
    assert.ok(f.charge > 0)
    hit(g, f, 62, 'bash', quiet)
    assert.ok(f.stun > 0 && !f.charge, 'only one move can resist a punch')
  })

  test(site.name + ' stays vulnerable to Rush during the braced counterattack', () => {
    const { g, f, tick } = firstAttack(site)
    hit(g, f, 62, 'bash', quiet)
    assert.equal(f.charge, 0)
    for (let n = 0; n < 780 && !f.charge; n++) tick()
    assert.ok(f.charge > 0 && f.combo === 2)
    hit(g, f, 62, 'bash', quiet)
    assert.ok(f.charge > 0, 'another punch still hurts but cannot cancel this counter')
    hit(g, f, 80, 'rush', quiet)
    assert.ok(f.stun > 0 && !f.charge)
  })

  test(site.name + ' gives a fresh warning after the Last Press interrupts its attack', () => {
    const { g, f, stage, tick } = firstAttack(site)
    g.pitch = -0.08
    tick({ fire: true })
    assert.ok(f.hp < f.max && f.charge > 0)
    if (site.id === 'split') g.player.z += railOffset
    g.run.elapsed = duration - dt
    const hp = f.hp
    tick()
    assert.ok(g.run.boss)
    assert.equal(f.charge, 0)
    assert.ok(f.recovery > 0)
    for (let n = 1; n < 288; n++) {
      tick()
      assert.equal(g.hp, 100)
      assert.ok(!g.run.dangers.some((d) => d.owner === f.id))
    }
    assert.equal(stage.slot, f.id)
    assert.equal(f.hp, hp)
    assert.ok(f.live && !stage.claimed)
    for (let n = 0; n < 420 && !f.charge; n++) tick()
    assert.ok(f.charge > 0)
    assert.equal(f.charge, f.wind)
  })

  test(site.name + ' is interrupted on the final step of a Rush, but not beyond reach', () => {
    for (const inside of [false, true]) {
      const { g, f, tick } = firstAttack(site)
      const reach = cast[f.kind].r + 1.18
      const start = reach + suit.burst * suit.dashSpeed + (inside ? -0.06 : 0.06)
      g.player.x = f.x - Math.sin(g.yaw) * start
      g.player.z = f.z + Math.cos(g.yaw) * start
      const frames = Math.round(suit.burst / dt)
      for (let n = 0; n < frames - 1; n++) tick({ dodge: !n, forward: 1 })
      assert.ok(distance(g.player, f) > reach)
      assert.equal(f.hp, f.max)
      tick({ forward: 1 })
      assert.ok(g.motion.dashed && !g.motion.dash)
      assert.equal(distance(g.player, f) < reach, inside)
      assert.equal(f.hp, inside ? f.max - 80 : f.max)
      assert.equal(f.charge === 0, inside)
      assert.equal(f.stun > 0, inside)
    }
  })
}
