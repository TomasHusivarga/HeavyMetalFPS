import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance } from '../scripts/model-review/house/map.ts'
import { newGame, neutral, step } from '../scripts/model-review/house/rules.ts'
import { extent, local } from '../scripts/model-review/survival/land.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun, duration } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'

const none = () => {}
function lastCall(player) {
  const g = newGame('jaw', createRun())
  Object.assign(g.run, { elapsed: duration - 0.01, pack: 90, wave: 11, spawnTimer: 1 })
  g.run.cooldown.driver = 30
  g.player = player
  assert.ok(g.run.field.open(player, 0.55))
  return g
}

test('The Press can threaten both wings of every breached vault even when facing off-axis', () => {
  for (const gate of gates)
    for (const side of [-1, 1]) {
      const offset = local(gate.zone, side * 12, 3.5)
      const g = lastCall({ x: gate.x + offset.x, z: gate.z + offset.z })
      g.run.field.breach(gate.secret)
      g.run.cases.find((c) => c.hidden && c.zone === gate.zone).opened = true
      g.yaw = 0.043
      let warned = false
      for (let n = 0; n < 12 * 60; n++) {
        step(g, neutral, 1 / 60, none)
        const f = g.foes.at(-1)
        if (f.spawn > 1.5) {
          assert.ok(g.run.field.open(f, cast.press.r))
          assert.ok(distance(f, g.player) >= 7.4 - 1e-6)
          assert.ok(g.run.field.sight(f, g.player))
          warned = true
        }
        if (f.charge) {
          assert.ok(g.run.field.sight(f, g.player))
          break
        }
      }
      assert.ok(warned && g.foes.at(-1).charge > 0, 'vault ' + gate.zone + ' / ' + side)
    }
})

test('The final bell brings one Press into a crowded district corner with time to react', () => {
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const g = lastCall({ x: x * (extent - 1), z: z * (extent - 1) })
      g.yaw = Math.atan2(x, -z)
      let count = 0
      for (let a = 3; a < 17; a += 2)
        for (let b = 3; b < 17; b += 2) {
          const p = { x: g.player.x - a * x, z: g.player.z - b * z }
          if (g.run.field.open(p, 0.6))
            Object.assign(g.foes[count++], p, { live: true, hp: 38, spawn: 0.4 })
        }
      assert.ok(count > 24)
      step(g, neutral, 1 / 120, none)
      assert.ok(!g.run.boss)
      for (let n = 0; n < 120 && !g.run.boss; n++) step(g, neutral, 1 / 120, none)
      const f = g.foes.at(-1)
      assert.ok(f.live && g.run.boss && f.spawn > 1.35)
      assert.ok(g.run.field.open(f, cast.press.r))
      assert.ok(
        g.foes.every((o) => !o.live || o === f || distance(f, o) >= cast.press.r + cast[o.kind].r),
      )
      for (let n = 0; n < 120; n++) step(g, neutral, 1 / 120, none)
      assert.ok(f.spawn > 0 && !f.charge)
      assert.equal(g.foes.filter((o) => o.live && o.kind === 'press').length, 1)
    }
})

test('The final phase shockwave reaches the far lane and a timed jump clears it', () => {
  for (const hz of [30, 120])
    for (const evade of [false, true]) {
      const g = lastCall({ x: 0, z: 16 })
      Object.assign(g.run, { boss: true, spawnTimer: 30 })
      const f = g.foes.at(-1)
      Object.assign(f, {
        live: true,
        awake: true,
        x: 0,
        z: -15,
        max: 11400,
        hp: 3000,
        stage: 1,
        combo: 1,
      })
      for (let n = 0; n < hz * 4.15; n++) {
        const jump = evade && n === Math.round(hz * 3.75)
        step(g, jump ? { ...neutral, jump } : neutral, 1 / hz, none)
      }
      assert.equal(f.stage, 2)
      assert.equal(g.hp, evade ? 100 : 74)
    }
})
