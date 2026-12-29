import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chase, distance, move, useField } from '../scripts/model-review/house/map.ts'
import { suit, travel } from '../scripts/model-review/house/roadie-motion.ts'
import { neutral, newGame } from '../scripts/model-review/house/rules.ts'
import { battlefield } from '../scripts/model-review/survival/field.ts'
import {
  altitude,
  extent,
  local,
  regions,
  stream,
  terrain,
  terrainHit,
} from '../scripts/model-review/survival/land.ts'
import {
  altars,
  barrels,
  buildings,
  caches,
  gates,
  overlaps,
  solids,
} from '../scripts/model-review/survival/venues.ts'

const start = { x: 0, z: 27 }
test('Both orders through every venue with real sprint and a closed vault', () => {
  const g = newGame('jaw')
  const field = battlefield()
  useField(field)
  const check = (point) => {
    const player = g.player
    for (let frame = 0; distance(player, point) > 0.27 && frame < 6000; frame++) {
      if (frame % 5 === 0) {
        const goal = chase(player, point, true)
        g.yaw = Math.atan2(goal.x - player.x, player.z - goal.z)
      }
      const before = g.y
      travel(g, { ...neutral, forward: 1, sprint: true }, 1 / 120, () => {})
      assert.ok(Math.abs(g.y - before) < 0.037, 'slope seam at ' + JSON.stringify(player))
      if (frame % 6 === 0) assert.ok(field.open(player, suit.radius - 1e-5), JSON.stringify(player))
    }
    assert.ok(distance(player, point) <= 0.27, JSON.stringify({ stuck: player, goal: point }))
  }
  try {
    assert.equal(buildings.length, 12)
    for (const c of caches) assert.equal(field.reachable(c, start), !c.hidden)
    for (const a of altars) {
      const front = local(a.zone, 0, -2)
      const back = local(a.zone, 0, 2)
      check({ x: a.x + front.x, z: a.z + front.z })
      assert.ok(field.sight(g.player, a))
      check({ x: a.x + back.x, z: a.z + back.z })
      const door = gates.find((gate) => gate.zone === a.zone)
      const hidden = caches.find((c) => c.hidden && c.zone === a.zone)
      assert.equal(field.sight(g.player, hidden), false)
      assert.ok(field.breach(door.secret))
      assert.ok(!field.breach(door.secret))
      assert.equal(field.sight(g.player, hidden), true)
      check(hidden)
      check(start)
    }
    for (const cache of caches.filter((c) => !c.hidden)) {
      check(cache)
      check(start)
    }
    for (const p of caches) assert.ok(field.open(p, 0.8), JSON.stringify(p))
    for (const p of [...barrels, ...altars]) {
      assert.ok(!field.open(p, 0.8), JSON.stringify(p))
      assert.ok(!solids.some((b) => overlaps(p, b, 0.8)), JSON.stringify(p))
    }
  } finally {
    useField()
  }
})
test('Rush contacts and perimeter are solid from both directions', () => {
  const field = battlefield()
  useField(field)
  const random = stream(982)
  try {
    for (let i = 0; i < 2200; i++) {
      const p = { x: (random() - 0.5) * 318, z: (random() - 0.5) * 318 }
      if (!field.open(p, suit.radius)) continue
      const dir = random() * Math.PI * 2
      for (let j = 0; j < 20; j++)
        move(p, 0.14 * Math.cos(dir), 0.14 * Math.sin(dir), suit.radius, true)
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) <= extent - suit.radius + 0.0001)
      assert.ok(!solids.some((b) => overlaps(p, b, suit.radius - 0.0001)))
      assert.ok(Math.abs(regions(p).reduce((a, b) => a + b) - 1) < 1e-7)
    }
  } finally {
    useField()
  }
})
test('Height changes agree with the first terrain intercept, including diagonal shots', () => {
  const rand = stream(215)
  for (let i = 0; i < 140; i++) {
    const p = { x: rand() * 220 - 110, z: rand() * 220 - 110 }
    const a = rand() * 6.28,
      dx = Math.sin(a),
      dz = Math.cos(a),
      slope = rand() * 0.65 - 0.48
    const eye = terrain(p) + 2.74
    const hit = terrainHit(p, dx, dz, eye, slope, 55)
    let t = 0
    while (t < 55 && eye + slope * t > altitude(p.x + dx * t, p.z + dz * t)) t += 0.01
    assert.ok(Math.abs(hit - t) < 0.011)
  }
})
