import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as map from '../scripts/model-review/house/map.ts'
import { neutral, newGame, objective, prompt, step } from '../scripts/model-review/house/rules.ts'

test('both decks must be silenced, with independent state on restart and a clean return to House Lights', () => {
  const decks = [
    { x: -8, z: 2, name: 'West deck' },
    { x: 8, z: 2, name: 'East deck' },
  ]
  const use = (g) => step(g, { ...neutral, use: true }, 1 / 120, () => {})
  const home = map.walls(false)
  const fixture = {
    terminals: decks,
    spawns: map.spawns,
    supplies: [],
    gate: { x: 0, z: -5, h: 5, w: 6, d: 1 },
    blocks: [],
    lift: { x: 1, z: -18 },
    mission: 'Silence the decks',
    exitVerb: 'Go down',
  }
  try {
    map.chooseMap(fixture)
    assert.equal(map.elevation({ x: 13, z: 1 }), 0)
    for (const sequence of [
      [0, 1],
      [1, 0],
    ]) {
      const g = newGame()
      g.foes = []
      assert.match(objective(g), /0 of 2/)
      g.player = { x: decks[sequence[0]].x, z: 4 }
      assert.ok(prompt(g).includes(decks[sequence[0]].name))
      use(g)
      use(g)
      assert.equal(g.power, false)
      assert.match(objective(g), /1 of 2/)
      assert.equal(map.ray({ x: 0, z: 0 }, 0, -1, g.power), 4.5)
      g.player = { x: decks[sequence[1]].x, z: 4 }
      use(g)
      assert.equal(g.power, true)
      assert.equal(map.ray({ x: 0, z: 0 }, 0, -1, g.power), 24)
      g.player = { ...fixture.lift }
      use(g)
      assert.ok(g.exit)
    }
  } finally {
    map.chooseMap()
  }
  assert.deepEqual(map.walls(false), home)
  assert.equal(map.elevation({ x: 13, z: 1 }), 2.1)
  assert.equal(objective(newGame()), 'Restore power at the breaker')
})
