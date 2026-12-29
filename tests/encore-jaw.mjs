import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { resupply } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

function arms() {
  const g = newGame('jaw', createRun())
  g.run.spawnTimer = 30
  const ejections = []
  function tick(input = {}) {
    step(g, { ...neutral, ...input }, 1 / 120, (name) => {
      if (name === 'eject') ejections.push([g.weapon, g.jawSpent, g.spent])
    })
  }
  function ready(input) {
    tick(input)
    for (let i = 0; i < 250 && (g.cool || g.reload); i++) tick()
    assert.equal(g.reload + g.cool, 0)
  }
  return { g, tick, ready, ejections }
}

test('Both guns keep their own fired cases through a swap and a top-off', () => {
  const { g, ready, ejections } = arms()
  ready({ fire: true })
  ready({ fire: true })
  ready({ equip: 'shotgun' })
  ready({ fire: true })
  ready({ equip: 'jaw' })
  assert.deepEqual([g.loaded, g.spare.loaded, g.jawSpent, g.spent], [4, 1, 2, 1])
  ready({ reload: true })
  ready({ equip: 'shotgun' })
  ready({ reload: true })
  assert.deepEqual(ejections, [
    ['jaw', 2, 1],
    ['shotgun', 0, 1],
  ])
  assert.deepEqual([g.loaded, g.spare.loaded, g.jawSpent, g.spent], [2, 6, 0, 0])
})

test('Hot Breech returns live rounds for two precision kills without creating extra cases', () => {
  const { g, tick, ready, ejections } = arms()
  g.run.rank.loader = 1
  g.run.rank.slugs = 1
  ready({ fire: true })
  assert.deepEqual([g.loaded, g.jawSpent], [5, 1])
  const targets = g.foes.filter((f) => f.kind === 'jaw-heavy').slice(0, 2)
  for (const [i, f] of targets.entries())
    Object.assign(f, { live: true, hp: 50, x: 0, z: 21 - i * 3 })
  g.pitch = 0
  tick({ fire: true })
  assert.equal(g.run.precision, 2)
  assert.deepEqual([g.loaded, g.jawSpent], [6, 0])
  assert.deepEqual(ejections, [])
})

test('Full resupply during cylinder extraction clears both guns without a late load', () => {
  const { g, tick, ready, ejections } = arms()
  ready({ equip: 'shotgun' })
  ready({ fire: true })
  ready({ equip: 'jaw' })
  ready({ fire: true })
  tick({ reload: true })
  for (let i = 0; i < 62; i++) tick()
  assert.deepEqual(ejections, [['jaw', 1, 1]])
  assert.ok(g.reload > 0)
  resupply(g, 2)
  const reserve = g.reserve
  for (let i = 0; i < 150; i++) tick()
  assert.deepEqual(
    [g.loaded, g.spare.loaded, g.jawSpent, g.spent, g.reload, g.reserve],
    [6, 2, 0, 0, 0, reserve],
  )
})
