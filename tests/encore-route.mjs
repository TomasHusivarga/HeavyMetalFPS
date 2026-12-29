import { clear, distance, point } from '../scripts/model-review/house/map.ts'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { neutral, newGame, step } from '../scripts/model-review/house/rules.ts'
import { radiansPerPixel } from '../scripts/model-review/look.ts'
import { beginEncore } from '../scripts/model-review/survival/director.ts'
import { pick } from '../scripts/model-review/survival/rewards.ts'
import { cast, levelY } from '../scripts/model-review/survival/roster.ts'
import { createRun, duration } from '../scripts/model-review/survival/run.ts'

export const ticks = 9
const path = [
  point(0, 26),
  point(-18, 23),
  point(-22, 0),
  point(-13, -17),
  point(0, -19),
  point(14, -14),
  point(17, 0),
  point(11, 22),
]
const priorities = [
  'chain',
  'feed',
  'encore',
  'plate',
  'coil',
  'napalm',
  'quake',
  'driver',
  'saw',
  'slugs',
  'loader',
  'leech',
  'tempo',
  'magnet',
  'rush',
  'repair',
  'cache',
]

function aim(g, target) {
  if (!target) return { dx: 0, dy: 0 }
  const angle = Math.atan2(target.x - g.player.x, g.player.z - target.z) - g.yaw
  const pitch = Math.atan2(
    levelY(target) + cast[target.kind].h * 0.18 - g.y,
    distance(g.player, target),
  )
  const dx = Math.round(Math.atan2(Math.sin(angle), Math.cos(angle)) / radiansPerPixel)
  const dy = Math.round((g.pitch - pitch) / radiansPerPixel)
  // Match the browser's integer mouse events, including floating-point accumulation.
  const samples = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 96))
  for (let i = 1; i <= samples; i++) {
    const part = (d) => Math.round((d * i) / samples) - Math.round((d * (i - 1)) / samples)
    g.yaw += part(dx) * radiansPerPixel
    g.pitch = Math.max(-1.55, Math.min(1.32, g.pitch - part(dy) * radiansPerPixel))
  }
  return { dx, dy }
}

function findTarget(g) {
  const a = g.player
  let target,
    score = Infinity,
    live = 0
  for (const foe of g.foes) {
    if (!foe.live || foe.hp <= 0 || foe.spawn) continue
    live++
    const range = distance(a, foe)
    const threat = range - (foe.kind === 'press' ? 9 : 0) - (foe.elite ? 3 : 0)
    if (range < 42 && threat < score && clear(a, foe, true)) {
      target = foe
      score = threat
    }
  }
  return { target, live }
}

function move(g, target, waypoint, elapsed, lastDodge) {
  const { player: a, run } = g
  const loot = run.cases.find(
    (b) => b.elite && !b.opened && distance(a, b) < 15 && clear(a, b, true),
  )
  const goal = run.field.course(a, loot ?? path[waypoint % path.length], suit.radius)
  const dir = Math.atan2(goal.x - a.x, a.z - goal.z) - g.yaw
  const empty = !g.loaded && !g.reserve
  const threatened = run.dangers.some(
    (d) => d.kind === 'shell' && d.life - d.age < 0.42 && distance(a, d) < d.radius + 0.35,
  )
  const input = {
    forward: Math.round(Math.cos(dir)),
    side: Math.round(Math.sin(dir)),
    sprint: threatened || elapsed % 52 < 19,
    fire: !!target && !empty,
    dodge:
      (threatened || (!!target?.charge && distance(a, target) < 4)) && g.time - lastDodge > 1.3,
    jump: run.dangers.some(
      (d) => d.kind === 'wave' && Math.abs(distance(a, d) - d.radius - 3) < 0.7,
    ),
    melee: empty && !!target && distance(a, target) < 2.8,
    use: false,
  }
  if (empty && !g.cool && !g.reload && g.spare.reserve + g.spare.loaded > 0)
    input.equip = g.weapon === 'jaw' ? 'shotgun' : 'jaw'
  return input
}

function advance(g, input, record) {
  const first = { ...neutral, ...input }
  const held = { ...first, dodge: false, jump: false, melee: false, use: false, equip: undefined }
  let count = 0
  for (; count < ticks && !g.run.offer && g.result === 'playing'; count++)
    step(g, count ? held : first, 1 / 120, record)
  return count
}

function choose(g, record) {
  const { cards } = g.run.offer
  const card = priorities.find((id) => cards.includes(id)) ?? cards[0]
  const index = cards.indexOf(card)
  if (!pick(g, index, record)) throw new Error('Invalid upgrade ' + card)
  return { pick: index, card }
}

export function livePilot() {
  let waypoint = 0,
    lastDodge = 0,
    swapped = -5
  return (g) => {
    if (g.run.offer) {
      const { cards } = g.run.offer
      const card = priorities.find((id) => cards.includes(id)) ?? cards[0]
      return { pick: cards.indexOf(card), card }
    }
    const { target } = findTarget(g)
    // The route planner applies its aim to a copy. Only pointer events should change the view.
    const facing = { ...g }
    const look = aim(facing, target)
    if (distance(g.player, path[waypoint % path.length]) < 1.9) waypoint++
    const elapsed = Math.floor((g.time * 120) / ticks)
    const input = move(facing, target, waypoint, elapsed, lastDodge)
    if (input.dodge) lastDodge = g.time
    if (target && g.time - swapped > 2.4 && g.spare.loaded && !g.draw && !g.reload) {
      const range = distance(g.player, target)
      if (g.weapon === 'jaw' && range < 7) input.equip = 'shotgun'
      if (g.weapon === 'shotgun' && range > 12) input.equip = 'jaw'
    }
    if (input.equip) swapped = g.time
    return { ...look, ...input }
  }
}

export function route(encores = 0, observe) {
  const options = { seed: 123, starter: 'driver', difficulty: 'loud' }
  const run = createRun(options)
  const g = newGame('jaw', run)
  const frames = []
  const events = {}
  const record = (name) => {
    events[name] = (events[name] ?? 0) + 1
  }
  let waypoint = 0,
    lastDodge = 0,
    maxLive = 0,
    steps = 0,
    offers = 0
  const maxFrames = ((duration + 120 + 240 * encores) * 120) / ticks
  for (let frame = 0; g.result === 'playing' && frame < maxFrames; frame++) {
    if (run.offer) {
      frames.push(choose(g, record))
      offers++
      continue
    }
    const a = g.player
    const { target, live } = findTarget(g)
    maxLive = Math.max(live, maxLive)
    const look = aim(g, target)
    if (distance(a, path[waypoint % path.length]) < 1.9) waypoint++
    const input = move(g, target, waypoint, frame - offers, lastDodge)
    if (input.dodge) lastDodge = g.time
    frames.push({ ...look, ...input })
    steps += advance(g, input, record)
    observe?.(g, frames.length, live)
    if (g.result === 'won' && run.loops < encores) {
      frames.push({ encore: run.loops + 1, kills: run.kills, bank: run.bank })
      if (!beginEncore(g)) throw new Error('Encore blocked after a win')
    }
  }
  const stats = {
    ...options,
    result: g.result,
    steps,
    seconds: Math.round(g.time),
    hp: g.hp,
    offers,
    kills: run.kills,
    manual: run.manual,
    shots: events.shot ?? 0,
    precision: run.precision,
    level: run.level,
    maxLive,
    wave: run.wave + 1,
    chests: run.chests,
    bank: run.bank,
    damage: Math.round(run.damageDealt),
    auto: Math.round(run.autoDamage),
    bossDown: run.bossDown,
    encores: run.loops,
    killer: run.killingBlow,
    events,
  }
  return { frames, stats }
}
