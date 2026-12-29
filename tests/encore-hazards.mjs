import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { bombard, hazards, shootFan, stomp } from '../scripts/model-review/survival/hazards.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'

const silent = () => {}
const tick = 1 / 120

function encounter() {
  const g = newGame('jaw', createRun())
  const press = g.foes.at(-1)
  Object.assign(press, { x: 0, z: 18, live: true, hp: 100, mark: { ...g.player } })
  return { g, press }
}

test('Spit hits on entry, even when the last protected tick ends inside the suit', () => {
  for (const protection of ['none', 'shield', 'rush']) {
    const { g, press } = encounter()
    shootFan(g, press, 1, silent)
    for (let i = 0; i < 81; i++) hazards(g, tick, silent)
    assert.equal(g.hp, 100)
    if (protection === 'shield') g.run.shield = tick
    if (protection === 'rush') g.motion.dash = tick
    hazards(g, tick, silent)
    assert.equal(g.run.dangers.length, 0, protection)
    g.run.shield = g.motion.dash = 0
    hazards(g, tick, silent)
    assert.equal(g.hp, protection === 'none' ? 86 : 100)
  }
})

test('A descending shot that clears the helmet before dropping cannot hit from behind', () => {
  const { g, press } = encounter()
  shootFan(g, press, 1, silent)
  Object.assign(g.run.dangers[0], { z: g.player.z + 0.8, y: g.y + 0.37, vy: -3.6 })
  hazards(g, tick, silent)
  assert.equal(g.hp, 100)
})

test('A level shot strikes rising ground, while aimed fire follows the uphill lane', () => {
  for (const aimed of [false, true]) {
    const { g, press } = encounter()
    Object.assign(press, { x: 44, z: 0, angle: Math.PI / 2 })
    g.player = { x: 63, z: 0 }
    g.y += terrain(g.player)
    shootFan(g, press, 1, silent)
    if (!aimed) g.run.dangers[0].vy = 0
    for (let i = 0; i < 200; i++) hazards(g, tick, silent)
    assert.equal(g.hp, aimed ? 86 : 100)
    if (!aimed) {
      const spark = g.run.fx.at(-1)
      assert.equal(spark.kind, 'spark')
      assert.ok(Math.abs(spark.y - terrain(spark)) < 1e-6)
    }
  }
})

test('A projectile strikes the sealed vault before the player, or passes through the breach', () => {
  const { x, z } = gates[0]
  for (const breached of [false, true]) {
    const { g, press } = encounter()
    if (breached) g.run.field.breach(0)
    g.player = { x, z: z - 1.5 }
    g.y += terrain(g.player)
    Object.assign(press, { x, z: z + 4, angle: Math.PI })
    shootFan(g, press, 1, silent)
    for (let i = 0; i < 60; i++) hazards(g, tick, silent)
    assert.equal(g.hp, breached ? 86 : 100)
    if (!breached) assert.ok(Math.abs(g.run.fx.at(-1).z - (z + 0.5)) < 1e-6)
  }
})

test('The shockwave stops at its final visible edge and can be jumped', () => {
  for (const [range, feet, hp] of [
    [32.64, 0, 74],
    [32.69, 0, 100],
    [10, 0.4, 100],
  ]) {
    const { g, press } = encounter()
    press.z = g.player.z - range
    g.feet = feet
    stomp(g, press, silent)
    for (let i = 0; i < 340; i++) hazards(g, tick, silent)
    assert.equal(g.hp, hp, String(range))
    assert.equal(g.run.dangers.length, 0)
  }
})

test('A lethal burn tick resolves before a simultaneous lethal salvo in either insertion order', () => {
  for (const reversed of [false, true]) {
    const { g, press } = encounter()
    g.hp = press.hp = 1
    bombard(g, press, silent)
    const shell = g.run.dangers[0]
    shell.age = shell.life - tick / 2
    g.run.dangers.push({ ...shell, x: press.x, z: press.z, kind: 'fire', age: 0.399, tick: 0.4 })
    if (reversed) g.run.dangers.reverse()
    hazards(g, tick, silent)
    assert.equal(g.hp, 1)
    assert.equal(g.run.bossDown, true)
    assert.equal(g.run.kills, 1)
    assert.equal(g.run.dangers.length, 0)
  }
})

test('A burn due one tick later cannot rescue a player killed by a salvo', () => {
  const { g, press } = encounter()
  g.hp = press.hp = 1
  bombard(g, press, silent)
  const shell = g.run.dangers[0]
  shell.age = shell.life - tick / 2
  g.run.dangers.push({ ...shell, x: press.x, z: press.z, kind: 'fire', age: 0.39, tick: 0.4 })
  hazards(g, tick, silent)
  assert.equal(g.result, 'dead')
  assert.equal(g.run.killingBlow, 'Mortar salvo')
  assert.equal(g.run.bossDown, false)
  assert.equal(press.hp, 1)
})
