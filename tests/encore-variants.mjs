import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame, neutral, step } from '../scripts/model-review/house/rules.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'
import { altars } from '../scripts/model-review/survival/venues.ts'
import { collect } from '../scripts/model-review/survival/rewards.ts'
const none = () => {}
function room() {
  const g = newGame('jaw', createRun())
  Object.assign(g.run, { pack: 2, spawnTimer: 30 })
  g.run.cooldown.driver = 30
  return g
}
function enemy(g, kind, z, variant, x = 0) {
  const f = g.foes.find((o) => !o.live && o.kind === kind)
  Object.assign(f, { x, z, variant, live: true, awake: true, hp: 240, max: 240 })
  return f
}
function move(g, s, input = neutral) {
  for (let f = 0; f < s * 120; f++) step(g, input, 1 / 120, none)
}
test('A burning Razorwing explodes into its pack when shot. A completed dive hurts the player and pays no scrap.', () => {
  const g = room()
  const mine = enemy(g, 'razorwire', 19, 'fuse')
  const near = enemy(g, 'snare', 21, 'base', 2)
  const far = enemy(g, 'snare', 5, 'base')
  hit(g, mine, 300, 'gun', none)
  assert.ok(near.hp < 195)
  assert.equal(far.hp, 240)
  assert.equal(g.hp, 100)
  assert.equal(g.run.manual, 1)
  const dive = enemy(g, 'razorwire', 24, 'fuse')
  move(g, 1)
  assert.equal(dive.hp, 0)
  assert.ok(g.hp < 100)
  assert.equal(g.run.kills, 1)
})
test('A chain cast has a fixed lane. Sidestepping or interrupting a winding hook avoids the pull.', () => {
  for (const mode of ['stand', 'sidestep', 'interrupt', 'rush']) {
    const g = room(),
      f = enemy(g, 'snare', 16, 'hook')
    move(g, 0.25)
    assert.equal(f.attack, 'hook')
    if (mode === 'interrupt') hit(g, f, 100, 'gun', none)
    move(g, 0.44, mode === 'sidestep' ? { ...neutral, side: 1 } : neutral)
    move(g, 0.56, mode === 'rush' ? { ...neutral, side: 1, dodge: true } : neutral)
    if (mode === 'stand') {
      assert.ok(g.hp < 100)
      assert.ok(g.player.z < 25)
    } else {
      assert.equal(g.hp, 100, mode)
      assert.ok(g.player.z > 26, mode)
    }
  }
})
test('The armored heavy turns body shots aside, leaving the crown, back and recovery vulnerable', () => {
  const g = room(),
    f = enemy(g, 'jaw-heavy', 16, 'guard')
  for (const [angle, recovery, pitch, damage] of [
    [0, 0, -0.099, 17.25],
    [Math.PI, 0, -0.099, 69],
    [0, 2, -0.099, 69],
    [0, 0, -0.025, 145],
  ]) {
    Object.assign(f, { angle, recovery, hp: 240 })
    g.pitch = pitch
    shoot(g, false, none)
    assert.ok(Math.abs(240 - f.hp - damage) < 0.1, [angle, recovery, pitch, 240 - f.hp].join(' '))
  }
})
test('A mender heals wounded allies in sight but cannot heal itself or the Press', () => {
  const g = room()
  const m = enemy(g, 'reliquary', 17, 'choir'),
    a = enemy(g, 'jaw-heavy', 13, 'base'),
    b = enemy(g, 'press', 11, 'base')
  a.hp = b.hp = m.hp = 110
  a.stun = b.stun = 8
  move(g, 1.8)
  assert.ok(a.hp > 110)
  assert.equal(m.hp, 110)
  assert.equal(b.hp, 110)
  assert.ok(g.run.fx.some((f) => f.kind === 'heal') || m.recovery > 0)
})
test('Cluster Kilnback leaves a second line of marked impacts for an advancing player to evade', () => {
  const g = room()
  enemy(g, 'kiln', 9, 'cluster')
  move(g, 0.9)
  const shells = g.run.dangers.filter((d) => d.kind === 'shell')
  assert.equal(shells.length, 5)
  assert.ok(new Set(shells.map((d) => d.z)).size > 1)
  assert.ok(shells.every((d) => d.life - d.age > 1 && g.run.field.open(d, 0.001)))
})
test('Each amp demands a real hold, pauses on leaving and pays a unique circuit once', () => {
  const g = room()
  for (const a of altars) {
    g.player = { x: a.x, z: a.z }
    for (let n = 0; n < 600; n++) collect(g, n === 0, 1 / 120, none)
    g.player = { x: 0, z: 0 }
    for (let n = 0; n < 360; n++) collect(g, false, 1 / 120, none)
    assert.ok(Math.abs(g.run.amps[a.zone - 1].charge - 0.5) < 0.001)
    g.player = { x: a.x, z: a.z }
    for (let n = 0; n < 640; n++) collect(g, false, 1 / 120, none)
    assert.equal(g.run.offer.type, 'amp')
    assert.equal(g.run.bank, a.zone * 35)
    assert.ok(g.run.circuits.has(a.zone))
    g.run.offer = null
  }
  assert.equal(g.run.circuits.size, 4)
})
