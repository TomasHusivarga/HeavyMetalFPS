import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance } from '../scripts/model-review/house/map.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { sideStages, stageReach } from '../scripts/model-review/survival/b-sides.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { beginEncore } from '../scripts/model-review/survival/director.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { hint } from '../scripts/model-review/survival/rewards.ts'
import { cast, enemyName } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

const silent = () => {}
const tick = (g, keys = {}) => step(g, { ...neutral, ...keys }, 1 / 120, silent)
function booth(site) {
  const g = newGame('jaw', createRun())
  g.player = { x: site.x, z: site.z }
  g.y = terrain(site) + 2.74
  g.yaw = Math.atan2(site.deck.x - site.x, site.z - site.deck.z)
  Object.assign(g.run, { pack: 1, spawnTimer: 30 })
  g.run.cooldown.driver = 30
  return g
}
function call(g, site) {
  tick(g, { use: true })
  const champion = g.foes.find((f) => f.live && f.variant === site.id)
  assert.ok(champion, 'Using the side stage should call its champion')
  return champion
}
for (const site of sideStages) {
  test(
    site.name + ' enters across an open lane only when called and pays once through Encore',
    () => {
      const g = booth(site),
        r = g.run
      const radius = cast[site.kind].r
      assert.ok(r.field.open(site, stageReach))
      assert.ok(r.field.open(site.deck, radius + 0.3))
      assert.ok(r.field.reachable(site, g.player))
      assert.ok(r.field.sight(site, site.deck, radius))
      tick(g)
      assert.equal(
        g.foes.some((f) => f.live),
        false,
      )
      assert.match(hint(g, 'Use Pad'), new RegExp('Use Pad.*' + site.name))
      const bank = r.bank
      const f = call(g, site)
      assert.equal(enemyName(f), site.name)
      assert.ok(f.elite && f.spawn >= 1.5)
      assert.ok(distance(f, site.deck) < 0.01)
      const hp = f.hp
      hit(g, f, hp * 2, 'gun', silent)
      assert.equal(f.hp, hp)
      for (let i = 0; i < 200; i++) tick(g, { use: true })
      assert.equal(g.foes.filter((o) => o.live).length, 1)
      assert.equal(f.spawn, 0)
      const stage = r.stages.find((s) => s.id === site.id)
      assert.equal(stage.slot, f.id)
      assert.equal(stage.claimed, false)
      const before = r.cases.length
      hit(g, f, hp * 2, 'gun', silent)
      hit(g, f, 300, 'gun', silent)
      assert.equal(stage.claimed, true)
      assert.equal(stage.slot, -1)
      assert.equal(r.bank, bank + 25)
      assert.equal(r.elites, 1)
      assert.equal(r.cases.length, before)
      assert.equal(stage.prizeUntil, r.elapsed + 3)
      assert.match(g.notice, site.id === 'hammer' ? /shockwave/ : /lightning/)
      assert.equal(hint(g), '')
      for (let i = 0; i < 170; i++) tick(g)
      tick(g, { use: true })
      assert.equal(
        g.foes.some((o) => o.live),
        false,
      )
      Object.assign(r, { boss: true, bossDown: true, finale: 0 })
      g.result = 'won'
      assert.ok(beginEncore(g))
      tick(g, { use: true })
      assert.ok(stage.claimed)
      assert.equal(
        g.foes.some((o) => o.live),
        false,
      )
      assert.equal(
        booth(site).run.stages.some((a) => a.claimed),
        false,
      )
    },
  )
  test(site.name + ' respects the activation radius, slot limits and finale', () => {
    const g = booth(site)
    g.player.z += stageReach + 0.1
    assert.equal(hint(g), '')
    tick(g, { use: true })
    g.player.z = site.z
    assert.ok(!g.foes.some((f) => f.live))
    const crowd = g.foes.filter((f) => f.kind === site.kind)
    for (const f of crowd)
      Object.assign(f, { live: true, hp: 300, spawn: 8, x: site.deck.x, z: site.deck.z })
    tick(g, { use: true })
    assert.ok(!g.run.stages.some((s) => s.claimed || s.slot >= 0))
    assert.ok(crowd.every((f) => g.foes[f.id] === f && f.live && f.hp === 300))
    for (const f of crowd) f.live = false
    g.run.boss = true
    tick(g, { use: true })
    assert.equal(
      g.foes.some((f) => f.live),
      false,
    )
    g.run.boss = false
    const f = call(g, site)
    assert.equal(f.id, crowd[0].id)
  })
  test(
    site.name + ' can be challenged again after retreat or a Press collapse, with no free trophy',
    () => {
      const g = booth(site)
      const f = call(g, site)
      f.spawn = 0
      g.player = { x: 0, z: 16 }
      tick(g)
      assert.ok(!f.live)
      assert.equal(
        g.run.stages.some((s) => s.claimed || s.slot >= 0),
        false,
      )
      g.player = { x: site.x, z: site.z }
      const retry = call(g, site)
      assert.notEqual(f, retry)
      const press = g.foes.at(-1)
      Object.assign(press, { live: true, x: site.x + 4, z: site.z, hp: 200 })
      g.run.boss = true
      hit(g, press, 300, 'gun', silent)
      assert.equal(
        g.run.stages.some((s) => s.claimed || s.slot >= 0),
        false,
      )
      assert.equal(g.run.elites, 0)
      for (let i = 0; i < 200; i++) tick(g)
      assert.equal(g.result, 'won')
      assert.ok(beginEncore(g))
      const last = call(g, site)
      assert.equal(last.hp, last.max)
    },
  )
}
