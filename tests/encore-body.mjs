import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { hit } from '../scripts/model-review/survival/damage.ts'
import { pursuit } from '../scripts/model-review/survival/pursuit.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'

const crateFace = 11 - 3.3 / 2
function setup(x = 8.05, hp = 50) {
  const g = newGame('shotgun', createRun())
  const f = g.foes.find((actor) => actor.kind === 'snare')
  Object.assign(f, { live: true, hp, x, z: 5 })
  Object.assign(g, { player: { x: x - 1.6, z: 5 }, yaw: Math.PI / 2, pitch: 0, y: 1.5 })
  const events = []
  const emit = (name, p, y) => events.push({ name, ...p, y })
  return { g, f, events, emit }
}

for (const attack of ['kick', 'shotgun', 'rush', 'nonlethal rush']) {
  test(`${attack} into the Pit crate gives one wall strike and one kill`, () => {
    for (const hz of [30, 120]) {
      const { g, f, events, emit } = setup(8.05, attack === 'nonlethal rush' ? 93 : 50)
      if (attack.endsWith('rush')) {
        g.motion.dash = 0.1
        g.motion.drive = { x: 1, z: 0 }
        pursuit(g, 1 / hz, emit)
        g.motion.dash = 0
      } else shoot(g, attack === 'kick', emit)
      assert.equal(f.hp > 0, attack === 'nonlethal rush')
      assert.ok(f.push.x > 0)
      assert.ok(!events.some((e) => e.name === 'slam'))
      g.yaw = 0
      for (let i = 0; i < hz * 2; i++) pursuit(g, 1 / hz, emit)
      assert.ok(Math.abs(f.x + cast.snare.r - crateFace) < 1e-6)
      const slams = events.filter((e) => e.name === 'slam')
      assert.equal(slams.length, 1)
      if (attack !== 'nonlethal rush') {
        assert.ok(Math.abs(slams[0].x - crateFace) < 0.05)
        assert.equal(slams[0].dx, 1)
      }
      assert.equal(events.filter((e) => e.name === 'fall').length, 1)
      assert.equal(g.run.kills, 1)
      assert.equal(g.run.drops.filter((d) => d.kind === 'xp').length, 1)
      assert.equal(f.live, false)
    }
  })
}

test('Open ground, slow contact and a fast skim along the crate stay quiet', () => {
  for (const x of [4, 6.7, 8.7]) {
    const { g, f, events, emit } = setup(x)
    if (x === 8.7) {
      g.player = { x: 8.5, z: 3.4 }
      g.yaw = Math.atan2(0.2, -1.6)
    }
    shoot(g, false, emit)
    assert.equal(f.hp, 0)
    for (let i = 0; i < 60; i++) pursuit(g, 1 / 60, emit)
    if (x !== 4) assert.ok(Math.abs(f.x + cast.snare.r - crateFace) < 1e-6)
    assert.ok(!events.some((e) => e.name === 'slam'))
  }
})

test('The back face reflects a direct kill but stays quiet for indirect kills and low cover', () => {
  for (const source of ['gun', 'blast', 'support', 'high']) {
    const { g, f, events, emit } = setup(11)
    if (source === 'high') f.kind = 'razorwire'
    f.z = 7.4
    g.player = { x: 11, z: 9 }
    hit(g, f, 100, source === 'high' ? 'gun' : source, emit)
    for (let i = 0; i < 60; i++) pursuit(g, 1 / 60, emit)
    assert.ok(Math.abs(f.z - cast[f.kind].r - 6.2) < 1e-6)
    const slams = events.filter((e) => e.name === 'slam')
    assert.equal(slams.length, source === 'gun' ? 1 : 0)
    if (source === 'gun') {
      assert.equal(slams[0].dz, -1)
      assert.ok(Math.abs(slams[0].z - 6.2) < 1e-6)
    }
  }
})
