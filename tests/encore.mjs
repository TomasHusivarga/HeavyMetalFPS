import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame, neutral, step } from '../scripts/model-review/house/rules.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { hazards } from '../scripts/model-review/survival/hazards.ts'
import { draft, pick, reroll } from '../scripts/model-review/survival/rewards.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'
import { altars, caches, gates } from '../scripts/model-review/survival/venues.ts'
import { capacity, isRig, supports, upgrades } from '../scripts/model-review/survival/gear.ts'
const none = () => {}
function runFor(g, secs, controls = neutral, emit = none) {
  for (let f = 0; f < secs * 120; f++) step(g, controls, 1 / 120, emit)
}
function encounter() {
  const g = newGame('jaw', createRun())
  Object.assign(g.run, { pack: 2, spawnTimer: 1000, nextElite: 1000 })
  return g
}
test('A burning patch killing the Press while a hostile salvo is still in flight ends the encounter exactly once', () => {
  const g = encounter(),
    r = g.run
  r.boss = true
  Object.assign(g.foes.at(-1), { x: 0, z: 16, hp: 3, live: true })
  const effect = { x: 0, z: 16, age: 0, life: 2, radius: 5, tick: 0, damage: 12 }
  r.dangers.push({ ...effect, kind: 'shell', owner: 4 }, { ...effect, kind: 'fire', owner: -1 })
  hazards(g, 1 / 120, none)
  assert.equal(r.dangers.length, 0)
  assert.ok(r.bossDown)
  runFor(g, 2)
  assert.equal(g.result, 'won')
  assert.equal(r.kills, 1)
  assert.equal(r.bank, 150)
})
test('Automatic support remains independent of the player’s shot, weapon reserve and aim', () => {
  for (const starter of supports) {
    const g = newGame('jaw', createRun({ starter }))
    Object.assign(g.run, { pack: 1, spawnTimer: 100 })
    const foe = g.foes.find((f) => f.kind === 'razorwire')
    Object.assign(foe, { x: 0, z: 30 - 1, hp: 20, live: true, stun: 8 })
    runFor(g, 2.1)
    assert.equal(foe.hp, 0, starter)
    assert.equal(g.run.autoDamage, 20)
    assert.equal(g.loaded, 6)
    assert.equal(g.pitch, -0.121)
    assert.equal(g.yaw, 0)
  }
})
test('A case freezes gameplay until one of three rewards is taken and rejects a repeated pick', () => {
  const g = encounter(),
    r = g.run
  const box = r.cases.find((c) => !c.hidden)
  g.player = { x: box.x, z: box.z }
  runFor(g, 0.1)
  assert.equal(r.offer.type, 'treasure')
  assert.equal(new Set(r.offer.cards).size, 3)
  const { time, player } = g
  runFor(g, 5, { ...neutral, fire: true, forward: 1 })
  assert.equal(g.time, time)
  assert.deepEqual(g.player, player)
  assert.ok(reroll(r))
  assert.equal(r.rerolls, 1)
  assert.ok(!pick(g, 10))
  assert.ok(pick(g, 1))
  assert.ok(!pick(g, 1))
  runFor(g, 0.1)
  assert.ok(!r.offer)
  assert.equal(r.chests, 1)
})
test('All starter rigs can evolve through treasure, never above the cap', () => {
  for (const starter of supports) {
    const g = encounter(),
      r = g.run
    r.rank[starter] = 3
    for (const kind of ['level', 'treasure']) {
      r.queue.push(kind)
      draft(r)
      assert.equal(r.offer.cards.includes(starter), kind === 'treasure')
      if (kind === 'treasure') assert.ok(pick(g, r.offer.cards.indexOf(starter)))
    }
    assert.equal(r.rank[starter], 4)
    for (const key of upgrades) r.rank[key] = capacity(key)
    r.queue.push('level')
    draft(r)
    assert.equal(new Set(r.offer.cards).size, 3)
    assert.ok(!r.offer.cards.some(isRig))
  }
})
test('Q breaks a marked door only on contact and every secret starts sealed again next run', () => {
  for (const [i, p] of gates.entries()) {
    const g = encounter(),
      a = altars[i],
      c = caches.find((c) => c.hidden && c.zone === p.zone)
    const angle = Math.atan2(p.x - a.x, a.z - p.z)
    g.player = { x: p.x - 2 * Math.sin(angle), z: p.z + 2 * Math.cos(angle) }
    g.yaw = angle
    runFor(g, 0.4, { ...neutral, forward: 1 })
    assert.equal(g.run.field.broken.size, 0)
    runFor(g, 0.6, { ...neutral, dodge: true, forward: 1 })
    assert.ok(g.run.field.sight(g.player, c))
    assert.equal(g.run.hidden, 1)
    assert.equal(g.run.offer.type, 'vault')
    assert.equal(createRun().field.broken.size, 0)
  }
})
test('Bursting barrels damage enemies once, and direct fire cannot shoot through a solid amp', () => {
  const g = encounter(),
    f = g.foes[0]
  Object.assign(f, { x: -13, z: -34, live: true, hp: 100 })
  g.player = { x: -13, z: -20 }
  shoot(g, false, none)
  assert.equal(f.hp, 100)
  const b = g.run.barrels[0]
  g.player = { x: b.x, z: b.z + 4 }
  g.pitch = Math.atan2(0.8 - g.y, 4)
  Object.assign(f, { x: b.x - 1, z: b.z, hp: 400 })
  shoot(g, false, none)
  assert.ok(!b.lit)
  assert.ok(f.hp < 200)
  const after = f.hp
  shoot(g, false, none)
  assert.equal(f.hp, after)
})
