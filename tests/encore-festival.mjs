import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance } from '../scripts/model-review/house/map.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { cast, levelY } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { approach, drive, look, options, sideRoute, ticks } from './encore-side-route.mjs'

export { ticks }

function summary(g) {
  const { run } = g
  return {
    ...options,
    seconds: g.time,
    hp: g.hp,
    kills: run.kills,
    manual: run.manual,
    position: { ...g.player },
    claimed: run.stages.filter((s) => s.claimed).map((s) => s.id),
  }
}

export function festivalRoute() {
  const { frames } = sideRoute('split')
  const run = createRun(options)
  const g = newGame('jaw', run)
  for (const input of frames) drive(g, input)
  assert.ok(run.stages.find((s) => s.id === 'split').claimed)
  const marks = { split: frames.length }

  function advance(input) {
    frames.push(input)
    drive(g, input)
    for (let i = 0; run.offer; i++) {
      assert.ok(i < 10, 'Reward queue did not clear')
      const { cards } = run.offer
      const card =
        ['plate', 'slugs', 'driver', 'leech', 'repair'].find((c) => cards.includes(c)) ?? cards[0]
      const choice = { pick: cards.indexOf(card), card }
      frames.push(choice)
      drive(g, choice)
    }
  }

  for (let i = 0; i < 200 && !marks.fork; i++) {
    const foe = g.foes
      .filter((f) => f.live && !f.spawn && f.hp > 0)
      .sort((a, b) => distance(g.player, a) - distance(g.player, b))[0]
    advance(foe ? { ...look(g, foe, levelY(foe)), fire: true } : {})
    if (run.fx.some((f) => f.kind === 'arc')) marks.fork = frames.length
  }
  assert.equal(run.rank.coil, 0, 'Coil lightning could mask a missing Fork Shot')
  assert.ok(marks.fork, 'No Fork Shot after Split Rail')

  const hammer = run.stages.find((s) => s.id === 'hammer')
  approach(g, hammer, advance)
  marks.arrival = frames.length
  advance({ use: true })
  marks.use = frames.length
  const foe = g.foes[hammer.slot]
  assert.equal(foe?.variant, 'hammer')
  for (let i = 0; i < 300 && !hammer.claimed; i++) {
    advance({ ...look(g, foe, levelY(foe) + cast[foe.kind].h * 0.25), fire: true })
  }
  assert.ok(hammer.claimed && run.stages.every((s) => s.claimed))
  marks.hammer = frames.length
  advance({ jump: true })
  assert.ok(g.feet > 0 && !run.dive)
  for (let i = 0; i < 18 && !run.dive; i++) advance({})
  assert.equal(g.feet, 0)
  assert.ok(run.dive > 0 && run.fx.some((f) => f.kind === 'dive'))
  marks.dive = frames.length
  return { frames, marks, stats: summary(g) }
}

if (import.meta.main) {
  test('Claim both B-Sides and trigger Fork Shot and Stage Dive in one Road Crew run', () => {
    const { frames, stats } = festivalRoute()
    const replay = newGame('jaw', createRun(options))
    for (const input of frames) drive(replay, input)
    assert.deepEqual(summary(replay), stats)
  })
}
