import assert from 'node:assert/strict'
import { test } from 'node:test'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { resupply } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

function session(run) {
  const g = newGame('shotgun', run)
  const events = []
  const tick = (input = {}) =>
    step(g, { ...neutral, ...input }, 1 / 120, (name) => {
      if (['shot', 'open', 'eject', 'load', 'snap', 'dry'].includes(name))
        events.push({
          name,
          ammo: g.loaded,
          reserve: g.reserve,
          time: g.time,
          spent: g.spent,
          reload: g.reload,
        })
    })
  function until(done, input) {
    for (let i = 0; i < 320 && !done(); i++) tick(input)
    assert.ok(done(), JSON.stringify(events))
  }
  return { g, tick, until, events }
}

for (const fast of [false, true])
  test(`Two fired shells leave before either replacement seats at ${fast ? 'maximum' : 'standard'} speed`, () => {
    const run = createRun()
    if (fast) {
      run.rank.loader = 3
      run.relics.add('feed')
    }
    const { g, until, tick, events } = session(run)
    until(() => g.reload > 0, { fire: true })
    const opened = g.time
    const loaded = g.reserve
    until(() => !g.reload, { fire: true, equip: 'jaw' })
    assert.equal(g.weapon, 'shotgun')
    assert.deepEqual(
      events.map((e) => e.name),
      ['shot', 'shot', 'open', 'eject', 'load', 'load', 'snap'],
    )
    const [first, second, , eject, a, b, ready] = events
    assert.deepEqual(
      [first.ammo, second.ammo, eject.spent, eject.ammo, a.ammo, b.ammo, ready.ammo],
      [1, 0, 2, 0, 1, 2, 2],
    )
    assert.equal(a.reserve, loaded - (fast ? 0 : 1))
    assert.equal(b.reserve, loaded - (fast ? 0 : 2))
    assert.ok(b.time - a.time > 0.039)
    assert.ok(ready.time - b.time > 0.11)
    assert.ok(Math.abs(ready.time - opened - 1.12 / (fast ? 2.29 : 1)) < 0.009)
    assert.equal(g.spent, 0)
    tick({ fire: true })
    assert.equal(g.loaded, 1)
    assert.equal(events.at(-1).name, 'shot')
  })

test('A top-off keeps the unfired barrel seated through a swap', () => {
  const { g, tick, until, events } = session()
  tick({ fire: true })
  until(() => g.weapon === 'jaw', { equip: 'jaw' })
  until(() => g.weapon === 'shotgun', { equip: 'shotgun' })
  until(() => g.reload > 0, { reload: true })
  until(() => !g.reload)
  const ejected = events.filter((e) => e.name === 'eject')
  assert.deepEqual(
    ejected.map((e) => [e.ammo, e.spent]),
    [[1, 1]],
  )
  assert.equal(events.filter((e) => e.name === 'load').length, 1)
  assert.deepEqual([g.loaded, g.reserve, g.spent], [2, 7, 0])
})

test('The last loose shell leaves one chamber empty on the next break', () => {
  const { g, tick, until, events } = session()
  g.reserve = 1
  until(() => g.reload > 0, { fire: true })
  until(() => g.reload === 0)
  assert.deepEqual([g.loaded, g.reserve], [1, 0])
  tick({ fire: true })
  until(() => !g.cool)
  tick({ fire: true })
  assert.equal(events.at(-1).name, 'dry')
  g.reserve = 2
  until(() => g.reload > 0)
  until(() => !g.reload)
  assert.deepEqual(
    events.filter((e) => e.name === 'eject').map((e) => e.spent),
    [2, 1],
  )
  assert.deepEqual([g.loaded, g.reserve, g.spent], [2, 0, 0])
})

test('A draft pauses the open breech and a full resupply clears the extractors', () => {
  const { g, tick, until, events } = session(createRun())
  until(() => g.reload > 0, { fire: true })
  until(() => g.reload < 0.73)
  const wait = g.reload
  g.run.offer = { cards: ['driver'], type: 'level' }
  for (let i = 0; i < 150; i++) tick({ fire: true })
  assert.equal(g.reload, wait)
  g.run.offer = undefined
  resupply(g, 2)
  assert.deepEqual([g.reload, g.loaded, g.spent], [0, 2, 0])
  tick()
  assert.equal(events.filter((e) => e.name === 'load').length, 0)
})
