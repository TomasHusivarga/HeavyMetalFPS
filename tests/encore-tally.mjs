import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { beginEncore } from '../scripts/model-review/survival/director.ts'
import { hazards } from '../scripts/model-review/survival/hazards.ts'
import { pursuit } from '../scripts/model-review/survival/pursuit.ts'
import { pick } from '../scripts/model-review/survival/rewards.ts'
import { levelY } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { shoot, stageDive, support } from '../scripts/model-review/survival/weapons.ts'

const none = () => {}
const manual = ['jaw', 'shotgun', 'bash', 'rush', 'dive', 'fork']
const rigs = ['driver', 'coil', 'napalm', 'saw', 'quake']

function totals(r) {
  const all = [...manual, ...rigs, 'blast']
  const sum = (tracks, key) => tracks.reduce((n, track) => n + r.tally[track][key], 0)
  assert.equal(sum(all, 'kills'), r.kills)
  assert.equal(sum(manual, 'kills'), r.manual)
  assert.ok(Math.abs(sum(all, 'damage') - r.damageDealt) < 1e-8)
  assert.ok(Math.abs(sum(rigs, 'damage') - r.autoDamage) < 1e-8)
}

function foe(g, hp, x = 0, z = 23, kind = 'snare') {
  const f = g.foes.find((o) => !o.live && o.kind === kind)
  return Object.assign(f, { live: true, hp, x, z })
}

test('A guarded body shot and its finishing shotgun hit divide actual health removed', () => {
  const g = newGame('jaw', createRun())
  const f = foe(g, 50, 0, 23, 'jaw-heavy')
  f.variant = 'guard'
  g.pitch = Math.atan((levelY(f) - g.y) / 4)
  shoot(g, false, none)
  assert.equal(f.hp, 32.75)
  g.weapon = 'shotgun'
  f.recovery = 1
  shoot(g, false, none)
  shoot(g, false, none)
  assert.deepEqual(g.run.tally.jaw, { damage: 17.25, kills: 0 })
  assert.deepEqual(g.run.tally.shotgun, { damage: 32.75, kills: 1 })
  assert.equal(f.killer, 'gun')
  totals(g.run)
})

test('Fork and Dive keep their combat rules while earning separate manual kills', () => {
  const g = newGame('jaw', createRun())
  g.run.stages.find((s) => s.id === 'split').claimed = true
  foe(g, 10)
  const fork = foe(g, 21, 3)
  shoot(g, false, none)
  assert.equal(fork.killer, 'gun')
  const dive = foe(g, 31, 4)
  stageDive(g, none)
  assert.equal(dive.killer, 'bash')
  foe(g, 41, 0, 25)
  shoot(g, true, none)
  foe(g, 51, 0, 26)
  g.motion.dash = 0.1
  g.motion.drive = { x: 0, z: -1 }
  pursuit(g, 1 / 120, none)
  for (const [track, damage] of Object.entries({ jaw: 10, fork: 21, dive: 31, bash: 41, rush: 51 }))
    assert.deepEqual(g.run.tally[track], { damage, kills: 1 }, track)
  assert.equal(g.run.manual, 5)
  totals(g.run)
})

test('Stacked charges get one blast kill separate from the gun that lit them', () => {
  const g = newGame('jaw', createRun())
  const fuse = foe(g, 15, 0, 23, 'razorwire')
  fuse.variant = 'fuse'
  g.pitch = Math.atan((levelY(fuse) - g.y) / 4)
  g.run.relics.add('chain')
  g.run.circuits.add(1)
  const victim = foe(g, 221, 2)
  shoot(g, false, none)
  assert.ok(fuse.precision)
  assert.equal(victim.killer, 'blast')
  assert.deepEqual(g.run.tally.jaw, { damage: 15, kills: 1 })
  assert.deepEqual(g.run.tally.blast, { damage: 221, kills: 1 })
  totals(g.run)
})

for (const track of rigs) {
  test(`Secondary rig ${track} earns its own kills before and after evolution`, () => {
    const g = newGame('jaw', createRun({ starter: track === 'driver' ? 'coil' : 'driver' }))
    const r = g.run
    r.cooldown[r.starter] = 30
    for (let rank = 1; rank <= 4; rank++) {
      r.offer = { type: rank === 4 ? 'treasure' : 'level', cards: [track], next: false }
      assert.ok(pick(g, 0))
      if (rank !== 1 && rank !== 4) continue
      const f = foe(g, 38, 0, 30)
      r.cooldown[track] = 0
      support(g, 1 / 120, none)
      if (track === 'napalm') {
        assert.equal(f.hp, 38)
        hazards(g, 0.15, none)
        r.dangers.length = 0
      }
      if (track === 'coil' && rank === 1) {
        assert.equal(f.hp, 10)
        r.cooldown.coil = 0
        support(g, 1 / 120, none)
      }
      assert.equal(f.hp, 0, track)
      assert.equal(f.killer, 'support')
      const kills = rank === 1 ? 1 : 2
      assert.deepEqual(r.tally[track], { damage: 38 * kills, kills }, track)
      totals(r)
    }
  })
}

test('Press cleanup pays nothing, Encore adds to the run and a restart starts empty', () => {
  const g = newGame('jaw', createRun({ starter: 'saw' }))
  const r = g.run
  r.boss = true
  const escort = foe(g, 80)
  const press = foe(g, 27, 0, 18, 'press')
  hit(g, press, 50, 'support', none)
  assert.equal(escort.hp, 0)
  assert.deepEqual(r.tally.saw, { damage: 27, kills: 1 })
  totals(r)
  g.result = 'won'
  r.finale = 0
  assert.ok(beginEncore(g))
  hit(g, foe(g, 12), 40, 'gun', none)
  assert.deepEqual(r.tally.jaw, { damage: 12, kills: 1 })
  assert.equal(r.kills, 2)
  totals(r)
  const next = newGame('jaw', createRun())
  totals(next.run)
  totals(r)
})
