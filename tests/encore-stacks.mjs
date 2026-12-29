import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

const quiet = () => {}

function spawn(g, kind, x) {
  const f = g.foes.find((o) => o.kind === kind && !o.live)
  const hp = cast[kind].health
  return Object.assign(f, { live: true, awake: true, hp, max: hp, x, z: 22 })
}

function bodyShot(starter) {
  const g = newGame('jaw', createRun({ starter }))
  Object.assign(g.run, { pack: 2, spawnTimer: 30 })
  if (starter) g.run.cooldown[starter] = 0
  g.pitch = 0
  const warden = spawn(g, 'reliquary', 0)
  step(g, { ...neutral, fire: true }, 1 / 120, quiet)
  return warden
}

for (const [rig, hp] of [
  ['driver', 17],
  ['coil', 28],
  ['quake', 1],
]) {
  test(
    'Simultaneous ' + rig + ' and Jawbreaker hits preserve the stronger stagger and shove',
    () => {
      const shot = bodyShot()
      assert.equal(shot.hp, 56)
      const both = bodyShot(rig)
      assert.equal(both.hp, hp)
      assert.ok(both.stun >= shot.stun, `stagger ${both.stun} < ${shot.stun}`)
      assert.ok(both.z <= shot.z, `pushed to ${both.z} instead of at least ${shot.z}`)
      if (rig === 'quake') assert.ok(both.z < shot.z)
    },
  )
}

function detonations({
  chain = false,
  heat = false,
  fuse = false,
  precision = true,
  source = 'gun',
}) {
  const g = newGame('jaw', createRun())
  const wing = spawn(g, 'razorwire', 0)
  if (fuse) wing.variant = 'fuse'
  if (chain) g.run.relics.add('chain')
  if (heat) g.run.circuits.add(1)
  const targets = [2, 5, 5.4].map((x) => spawn(g, 'kiln', x))
  const sounds = []
  hit(g, wing, 150, source, (name) => sounds.push(name), g.player, precision)
  assert.equal(g.run.kills, 1)
  const damage = targets.map((f) => f.max - f.hp)
  const blasts = Number(damage[0] > 0)
  assert.equal(sounds.filter((s) => s === 'blast').length, blasts)
  assert.equal(g.run.fx.filter((f) => f.kind === 'blast').length, blasts)
  return damage
}

test('White Heat and Chain Reaction both apply to a gun precision kill within their own reach', () => {
  const heat = detonations({ heat: true })
  const chain = detonations({ chain: true })
  assert.ok(heat[1] > 0 && heat[2] === 0 && chain[0] > 0 && chain[1] === 0)
  const both = detonations({ chain: true, heat: true })
  assert.ok(
    Math.abs(both[0] - heat[0] - chain[0]) < 1e-8,
    `expected ${heat[0] + chain[0]}, received ${both[0]}`,
  )
  assert.deepEqual(both.slice(1), heat.slice(1))
  assert.deepEqual(detonations({ chain: true, heat: true, precision: false }), chain)
  assert.deepEqual(
    detonations({ chain: true, heat: true, precision: false, source: 'support' }),
    [0, 0, 0],
  )
})

test('Fusewing blast preserves both earned powers without duplicate flashes, sounds or kill credit', () => {
  const blast = detonations({ fuse: true })
  const rewards = detonations({ heat: true, chain: true })
  const all = detonations({ fuse: true, heat: true, chain: true })
  assert.ok(blast[2] > 0)
  for (const [i, d] of all.entries())
    assert.ok(Math.abs(d - blast[i] - rewards[i]) < 1e-8, `fuse overlap at ${i}`)
})
