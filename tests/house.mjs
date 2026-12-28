import assert from 'node:assert/strict'
import {
  breaker,
  clear,
  distance,
  elevation,
  lift,
  point,
} from '../scripts/model-review/house/map.ts'
import { guards, neutral, newGame, step } from '../scripts/model-review/house/rules.ts'

function tick(g, action = {}, frames = 1) {
  for (let i = 0; i < frames; i++) step(g, { ...neutral, ...action }, 1 / 120, () => {})
}
const dead = newGame()
tick(dead, {}, 1600)
assert.equal(dead.result, 'dead')
const gate = newGame()
tick(gate, { use: true, fire: true, forward: 1 }, 480)
assert.ok(!gate.power && gate.player.z > 6)
assert.equal(gate.foes[0].hp <= 0, true)
assert.equal(clear(point(0, 8), point(0, 1), false), false)
assert.equal(clear(point(0, 8), point(0, 1), true), true)
const empty = newGame()
empty.reserve = empty.loaded = 0
tick(empty, { melee: true }, 600)
assert.ok(empty.foes[0].hp <= 0)
for (const side of [-1, 1]) {
  const g = newGame()
  function run(goal, limit = 900) {
    for (let i = 0; i < limit; i++) {
      const a = g.player,
        d = distance(a, goal)
      const target = g.foes
        .filter((f) => f.live && f.hp > 0 && clear(a, f, g.power))
        .sort((l, r) => distance(l, a) - distance(r, a))[0]
      g.pitch = target ? Math.atan2(elevation(target) - elevation(a), distance(a, target)) : 0
      if (target) g.yaw = Math.atan2(target.x - a.x, a.z - target.z)
      const angle = Math.atan2(goal.x - a.x, a.z - goal.z) - g.yaw
      const move = d > 0.15
      tick(g, {
        forward: move ? Math.cos(angle) : 0,
        side: move ? Math.sin(angle) : 0,
        fire: !!target && distance(a, target) < 6,
        melee: !g.loaded && !g.reserve,
      })
      if (!move && (!g.power || !guards(g))) return
    }
    throw Error(
      JSON.stringify([g.player, g.hp, g.reserve, g.foes.map((f) => [f.x, f.z, f.hp, f.goal])]),
    )
  }
  for (const dest of side < 0
    ? [point(0, 9), point(-9.7, 9), point(-9.7, 1), point(0, 1)]
    : [point(0, 14), point(13, 14), point(13, -9.8), point(2, -9.8), point(2, 1)])
    run(dest)
  run(point(0, -1))
  assert.ok(distance(g.player, breaker) < 2.9)
  tick(g, { use: true })
  assert.ok(g.power)
  run(point(3, -1))
  run(point(3, -9))
  run(lift)
  tick(g, { use: true }, 330)
  assert.equal(g.result, 'won')
  console.log(side, g.time, g.hp, g.reserve)
}

const cache = newGame()
cache.player = point(14, -16)
tick(cache, {}, 2)
assert.ok(cache.secret)
assert.equal(cache.hp, 150)
assert.equal(cache.reserve, 16)
const early = newGame()
early.player = { ...lift }
tick(early, { use: true })
assert.equal(early.exit, 0)
early.power = true
tick(early, { use: true })
assert.equal(early.exit, 0)
const pair = newGame()
tick(pair, { fire: true }, 40)
assert.equal(pair.loaded, 0)
tick(pair, { fire: true }, 95)
assert.equal(pair.loaded, 0)
tick(pair, { fire: true }, 54)
assert.equal(pair.loaded, 2)
assert.equal(pair.reserve, 6)
tick(pair, { fire: true }, 30)
assert.equal(pair.loaded, 1)
