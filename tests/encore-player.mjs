import { clear, distance, point } from '../scripts/model-review/house/map.ts'
import { newGame, neutral, step } from '../scripts/model-review/house/rules.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { pick } from '../scripts/model-review/survival/rewards.ts'
import { cast, levelY } from '../scripts/model-review/survival/roster.ts'

export function playRun({
  seed = 123,
  starter = 'driver',
  difficulty = 'loud',
  style = 'circle',
  seconds = 580,
  manual = true,
  skill = 1,
  preference = [],
  sample,
  frameTicks = 6,
} = {}) {
  const run = createRun({ seed, starter, difficulty })
  const g = newGame('jaw', run)
  const events = {},
    drafts = [],
    minute = [],
    hits = []
  let shots = 0,
    lastFire = -1,
    lastEvade = 0,
    maxLive = 0,
    lastGoal = 0
  const record = (name) => {
    events[name] = (events[name] ?? 0) + 1
    if (name === 'hurt') hits.push([Math.round(g.time), g.hp])
  }
  const priorities = [
    ...preference,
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
  const path = [
    [0, 26],
    [-18, 23],
    [-22, 0],
    [-13, -17],
    [0, -19],
    [14, -14],
    [17, 0],
    [11, 22],
  ]
  for (let frame = 0; g.result === 'playing' && g.time < seconds; frame++) {
    while (run.offer) {
      const card = priorities.find((k) => run.offer.cards.includes(k)) ?? run.offer.cards[0]
      drafts.push([Math.round(g.time), card])
      pick(g, run.offer.cards.indexOf(card))
    }
    const a = g.player
    const pack = g.foes.filter((f) => f.live && f.hp > 0 && !f.spawn)
    maxLive = Math.max(maxLive, pack.length)
    const visible = pack.filter((f) => distance(a, f) < 42 && clear(a, f, true))
    const threat = (f) => distance(a, f) - (f.kind === 'press' ? 9 : 0) - (f.elite ? 3 : 0)
    const target = visible.sort((l, r) => threat(l) - threat(r))[0]
    const input = { ...neutral }
    if (style !== 'idle') {
      if (target && manual) {
        const d = distance(a, target)
        const jitter = Math.sin(frame * 67 + 11) * (1 - skill)
        g.yaw = Math.atan2(target.x - a.x, a.z - target.z) + jitter * 0.18
        g.pitch = Math.atan2(levelY(target) + cast[target.kind].h * 0.18 - g.y, d) + jitter * 0.12
        if (!g.loaded && !g.reserve && g.spare.reserve + g.spare.loaded > 0)
          input.equip = g.weapon === 'jaw' ? 'shotgun' : 'jaw'
        if (!g.loaded && !g.reserve && d < 2.8) input.melee = true
        input.fire = g.time - lastFire > 0.12
        if (input.fire) lastFire = g.time
      }
      const boss = g.foes.at(-1)
      if (style === 'circle' || style === 'roam') {
        if (style === 'circle') {
          let goal = point(...path[lastGoal % path.length])
          if (distance(a, goal) < 1.9) {
            lastGoal++
            goal = point(...path[lastGoal % path.length])
          }
          const look = run.field.course(a, goal)
          const angle = Math.atan2(look.x - a.x, a.z - look.z) - g.yaw
          input.forward = Math.round(Math.cos(angle))
          input.side = Math.round(Math.sin(angle))
        } else {
          input.forward = 1
          if (!target) g.yaw += 0.012
        }
        input.sprint = skill > 0.8 && frame % 52 < 19
        if (target?.charge && distance(a, target) < 4 && g.time - lastEvade > 1.3 && skill > 0.6) {
          input.dodge = true
          lastEvade = g.time
        }
      }
      if (
        boss.live &&
        run.dangers.some((d) => d.kind === 'wave' && Math.abs(distance(a, d) - d.radius - 3) < 0.7)
      )
        input.jump = true
    }
    const old = events.shot ?? 0
    for (let j = 0; j < frameTicks && !run.offer; j++)
      step(g, j === 0 ? input : { ...input, dodge: false, jump: false }, 1 / 120, record)
    shots += (events.shot ?? 0) - old
    if (minute.length <= Math.floor(g.time / 60))
      minute.push([Math.floor(g.time), g.hp, run.level, run.kills, pack.length, g.reserve])
    sample?.(g, frame, input)
  }
  return {
    result: g.result,
    seconds: Math.round(g.time),
    hp: g.hp,
    kills: run.kills,
    manual: run.manual,
    shots,
    maxLive,
    level: run.level,
    killer: run.killingBlow,
    damage: Math.round(run.damageDealt),
    auto: Math.round(run.autoDamage),
    bank: run.bank,
    chests: run.chests,
    hits: hits.length,
    path: lastGoal,
    final: Math.round(g.foes.at(-1).hp),
    loc: g.player,
    events,
    drafts,
    minute,
  }
}
if (process.argv[1]?.endsWith('encore-player.mjs')) {
  for (const opts of JSON.parse(process.argv[2] ?? '[{}]')) {
    console.time('run')
    const { events, drafts, minute, ...stats } = playRun(opts)
    console.log(JSON.stringify([opts, stats, minute, drafts]))
    console.timeEnd('run')
  }
}
