import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance } from '../scripts/model-review/house/map.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { radiansPerPixel } from '../scripts/model-review/look.ts'
import { sideStages } from '../scripts/model-review/survival/b-sides.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { pick } from '../scripts/model-review/survival/rewards.ts'
import { airborne, cast, levelY } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { ticks } from './encore-route.mjs'

export { approach, drive, look, options, ticks }

const options = { seed: 123, starter: 'driver', difficulty: 'road' }
const silent = () => {}

function drive(g, input) {
  if (input.pick !== undefined) {
    assert.equal(g.run.offer?.cards[input.pick], input.card)
    assert.ok(pick(g, input.pick, silent))
    return
  }
  assert.ok(!g.run.offer)
  g.yaw += (input.dx ?? 0) * radiansPerPixel
  g.pitch = Math.max(-1.55, Math.min(1.32, g.pitch - (input.dy ?? 0) * radiansPerPixel))
  const controls = { ...neutral, ...input }
  for (let i = 0; i < ticks && !g.run.offer; i++) {
    step(g, controls, 1 / 120, silent)
    controls.use = controls.jump = controls.dodge = false
    if (controls.equip === g.weapon) controls.equip = undefined
    assert.equal(g.result, 'playing', `Died at ${g.time}`)
    assert.ok(g.run.field.open(g.player, suit.radius))
  }
}

function look(g, target, height) {
  const angle = Math.atan2(target.x - g.player.x, g.player.z - target.z) - g.yaw
  const pitch = Math.atan2(height - g.y, distance(g.player, target))
  const x = Math.atan2(Math.sin(angle), Math.cos(angle)) / radiansPerPixel
  const y = (g.pitch - pitch) / radiansPerPixel
  // Keep each turn inside one browser mouse sample.
  const scale = Math.max(1, Math.hypot(x, y) / 95)
  return { dx: Math.round(x / scale), dy: Math.round(y / scale) }
}

function summary(g, id) {
  const { run } = g
  return {
    ...options,
    id,
    seconds: g.time,
    hp: g.hp,
    kills: run.kills,
    manual: run.manual,
    auto: Math.round(run.autoDamage),
    position: { ...g.player },
    claimed: run.stages?.find((s) => s.id === id)?.claimed,
  }
}

function approach(g, stage, advance) {
  for (let i = 0; i < 900 && distance(g.player, stage) > 0.6; i++) {
    const goal = g.run.field.course(g.player, stage, suit.radius)
    const { dx, dy } = look(g, goal, terrain(goal) + suit.eye)
    const dir = Math.atan2(goal.x - g.player.x, g.player.z - goal.z) - g.yaw - dx * radiansPerPixel
    advance({
      dx,
      dy,
      forward: Math.round(Math.cos(dir)),
      side: Math.round(Math.sin(dir)),
      sprint: true,
    })
  }
  assert.ok(distance(g.player, stage) <= 0.6, JSON.stringify(summary(g, stage.id)))
  const faceDeck = () => look(g, stage.deck, terrain(stage.deck) + cast[stage.kind].y)
  for (let i = 0; i < 20; i++) {
    const input = faceDeck()
    if (!input.dx && !input.dy) break
    advance(input)
  }
  assert.ok(distance(g.player, stage) <= 0.6 && !faceDeck().dx && !faceDeck().dy)
}

function respond(g, foe, attack, marks) {
  const height = levelY(foe) + (airborne(foe.kind) ? 0 : cast[foe.kind].h * 0.25)
  const input = look(g, foe, height)
  if (attack?.kind === 'wave' && !g.feet && !marks.jump) {
    const gap = distance(g.player, attack) - attack.radius
    if (gap <= 3.5 && gap > 0) input.jump = true
  }
  if (marks.attack && !foe.spawn) {
    input.fire = true
    if (g.weapon === 'shotgun' && !g.loaded && g.cool <= ticks / 120) input.equip = 'jaw'
  }
  return input
}

export function sideRoute(id, { approachOnly = false } = {}) {
  const stage = sideStages.find((s) => s.id === id)
  assert.ok(stage, `Unknown stage ${id}`)
  const run = createRun(options)
  const g = newGame('jaw', run)
  const frames = []
  const marks = {}
  function advance(input) {
    frames.push(input)
    drive(g, input)
    for (let i = 0; run.offer; i++) {
      assert.ok(i < 10, 'Reward queue did not clear')
      const { cards } = run.offer
      const card = ['plate', 'driver', 'coil', 'tempo'].find((c) => cards.includes(c)) ?? cards[0]
      const choice = { pick: cards.indexOf(card), card }
      frames.push(choice)
      drive(g, choice)
    }
  }
  approach(g, stage, advance)
  marks.arrival = frames.length
  advance({ use: true, equip: 'shotgun' })
  marks.use = frames.length
  if (approachOnly) return { frames, marks, stats: summary(g, id) }
  const active = run.stages?.find((s) => s.id === id)
  assert.ok(active?.slot >= 0, `E did not activate ${stage.name}`)
  const foe = g.foes[active.slot]
  assert.equal(foe.variant, id)
  assert.equal(foe.kind, stage.kind)
  for (let i = 0; i < 300 && !active.claimed; i++) {
    if (foe.charge > 0) marks.wind ??= frames.length
    const attack = run.dangers.find(
      (d) => d.owner === foe.id && d.kind === (id === 'hammer' ? 'wave' : 'spit'),
    )
    if (attack) marks.attack ??= frames.length
    const input = respond(g, foe, attack, marks)
    advance(input)
    if (input.jump && g.feet > 0) marks.jump = frames.length
  }
  assert.ok(active.claimed && marks.wind && marks.attack, JSON.stringify({ id, marks }))
  if (id === 'hammer') assert.ok(marks.jump)
  marks.claimed = frames.length
  return { frames, marks, stats: summary(g, id) }
}

if (import.meta.main) {
  for (const stage of sideStages)
    test(`Reach and beat ${stage.name} from a fresh Road Crew run`, () => {
      const { frames, stats } = sideRoute(stage.id)
      const replay = newGame('jaw', createRun(options))
      for (const input of frames) drive(replay, input)
      assert.deepEqual(summary(replay, stage.id), stats)
    })
}
