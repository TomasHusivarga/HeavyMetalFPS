import assert from 'node:assert/strict'
import { test } from 'node:test'
import { playRun } from './encore-player.mjs'

test('The Pit teaches each ordinary enemy before its first elite', () => {
  const ordinary = new Map()
  const elites = new Map()
  const run = playRun({
    seed: 123,
    seconds: 285,
    difficulty: 'road',
    sample(g) {
      for (const foe of g.foes) {
        if (!foe.live || !foe.hp || foe.spawn) continue
        const seen = foe.elite ? elites : ordinary
        if (!seen.has(foe.kind)) seen.set(foe.kind, g.time)
      }
    },
  })
  assert.ok(run.seconds >= 280, 'The opening route must reach the second half of the set')
  assert.equal(elites.size, 4)
  for (const [kind, time] of elites) {
    const intro = ordinary.get(kind)
    assert.ok(
      intro + 5 < time,
      `${kind} needs time to attack before the elite. First ordinary ${intro}s, elite ${time}s`,
    )
  }
})
