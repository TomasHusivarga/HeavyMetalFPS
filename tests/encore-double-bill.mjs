import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inputState } from '../scripts/model-review/house/input.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { openCareer } from '../scripts/model-review/survival/career.ts'
import { finishIds } from '../scripts/model-review/survival/finishes.ts'
import { cast, levelY } from '../scripts/model-review/survival/roster.ts'
import { duration } from '../scripts/model-review/survival/run.ts'
import { drive } from './encore-headliner.mjs'
import { livePilot, ticks } from './encore-route.mjs'
import { approach, look } from './encore-side-route.mjs'
import { tour } from './encore-tour.mjs'

export { ticks }

export function doubleBill() {
  const { frames, marks, stats: circuit } = tour()
  const save = new Map()
  const career = openCareer(() => ({
    getItem: (key) => save.get(key) ?? null,
    setItem: (key, value) => save.set(key, value),
  }))
  const run = career.start(circuit.seed)
  assert.equal(run.difficulty, 'loud')
  assert.equal(run.starter, 'driver')
  assert.equal(career.data.patch, null)
  const g = newGame('jaw', run)
  const controls = inputState()
  const pilot = livePilot()
  let steps = 0
  for (const input of frames) steps += drive(g, input, controls)
  assert.equal(g.time, circuit.seconds)
  assert.equal(run.hidden, 4)
  assert.equal(run.circuits.size, 4)

  function advance(input) {
    frames.push(Object.fromEntries(Object.entries(input).filter(([, value]) => value)))
    steps += drive(g, input, controls)
    for (let i = 0; run.offer; i++) {
      assert.ok(i < 10, 'Reward queue did not clear')
      const choice = pilot(g)
      frames.push(choice)
      drive(g, choice, controls)
    }
  }

  for (const id of ['hammer', 'split']) {
    const stage = run.stages.find((s) => s.id === id)
    approach(g, stage, advance)
    advance({ use: true })
    marks[id + 'Use'] = frames.length
    const foe = g.foes[stage.slot]
    assert.equal(foe?.variant, id)
    for (let i = 0; i < 300 && !stage.claimed; i++) {
      advance({ ...look(g, foe, levelY(foe) + cast[foe.kind].h * 0.25), fire: true })
    }
    assert.ok(stage.claimed, stage.name)
    marks[id] = frames.length
  }

  const maxFrames = ((duration + 120) * 120) / ticks
  while (g.result === 'playing' && frames.length < maxFrames) {
    advance(pilot(g))
    if (run.boss && !marks.pressHit) {
      const press = g.foes.find((f) => f.kind === 'press' && f.live)
      if (press && press.hp < press.max && press.killer === 'gun') marks.pressHit = frames.length
    }
  }
  const stats = {
    seed: run.seed,
    starter: run.starter,
    difficulty: run.difficulty,
    result: g.result,
    steps,
    seconds: g.time,
    hp: g.hp,
    offers: frames.filter((f) => f.pick !== undefined).length,
    kills: run.kills,
    manual: run.manual,
    level: run.level,
    bank: run.bank,
    vaults: run.hidden,
    circuits: [...run.circuits],
    claimed: run.stages.filter((s) => s.claimed).map((s) => s.id),
    bossDown: run.bossDown,
  }
  assert.equal(g.result, 'won', JSON.stringify(stats))
  assert.ok(marks.pressHit && run.bossDown, 'Expected a gun hit on the Last Press before victory')
  assert.deepEqual(stats.claimed.toSorted(), ['hammer', 'split'])
  assert.equal(run.loops, 0)
  const { unlocked } = career.bank(g)
  assert.deepEqual(new Set(unlocked), new Set(finishIds.filter((id) => id !== 'stock')))
  return { frames, marks, stats }
}

if (import.meta.main) {
  test('Earn both B-Sides and six finishes in one fresh Loud run through the Last Press', () => {
    doubleBill()
  })
}
