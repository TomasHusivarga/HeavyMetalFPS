import { clear, distance, type Point, point } from '../house/map.ts'
import type { Emit, Foe, Game, Session } from '../house/rules.ts'
import { type SideStage, stageUnderfoot } from './b-sides.ts'
import { terrain } from './land.ts'
import { ampRange, heal, resupply, tell } from './rewards.ts'
import { alternatives, cast, enemySlot, type Species, tank } from './roster.ts'
import { difficulties, duration, type Run, setTime, waveCount, waveSeconds } from './run.ts'

const waves: [string, Species[]][] = [
  ['First blood', ['razor', 'razorwire', 'snare', 'razorwire']],
  ['Cut the wire', ['razorwire', 'razorwire', 'razorwire', 'snare', 'reliquary']],
  ['Body check', ['jaw-heavy', 'razor', 'snare', 'razorwire']],
  ['Lock and key', ['reliquary', 'snare', 'razorwire', 'razorwire', 'razor']],
  ['Into the furnace', ['kiln', 'razorwire', 'snare', 'razor', 'razorwire']],
  [
    'Steel rain',
    ['reliquary', 'razorwire', 'razorwire', 'razor', 'razorwire', 'snare', 'razorwire', 'kiln'],
  ],
  ['The hook', ['snare', 'razor', 'snare', 'jaw-heavy', 'razorwire']],
  ['Red sky', ['razorwire', 'razorwire', 'reliquary', 'razorwire', 'kiln']],
  ['The crush', ['jaw-heavy', 'snare', 'razor', 'razorwire', 'kiln', 'snare']],
  ['Cold iron', ['reliquary', 'snare', 'razorwire', 'jaw-heavy', 'razor']],
  ['Stage dive', ['razorwire', 'razorwire', 'razorwire', 'snare', 'kiln']],
  ['Last call', ['kiln', 'razorwire', 'jaw-heavy', 'razor', 'snare', 'reliquary', 'razorwire']],
]
export const waveTitle = (index: number) => waves[index % waves.length][0]
const waveIndex = (r: Run) => r.wave + (r.endless ? waves.length - waveCount(r) : 0)
const escalation = (r: Run) => Math.min(r.loops, 5)
const eliteDelay = 18

function wonSet(g: Game): g is Session {
  return g.result === 'won' && !!g.run?.boss && g.run.bossDown && g.run.finale <= 0 && g.hp > 0
}

export function beginEncore(g: Game): boolean {
  if (!wonSet(g)) return false
  const r = g.run
  r.loops++
  r.endless = true
  r.setStarted = r.elapsed
  r.boss = r.bossDown = r.banked = false
  r.finale = r.wave = r.warning = r.tether.time = 0
  r.fx.length = r.dangers.length = r.shards.length = 0
  r.cases = r.cases.filter((c) => !c.elite || !c.opened)
  for (const f of g.foes) {
    f.live = false
    f.hp = 0
  }
  r.pack = 1
  r.nextElite = r.elapsed + eliteDelay
  r.spawnTimer = r.relief = 2
  r.shield = Math.max(2, r.shield)
  heal(g, 30)
  resupply(g, 6)
  tell(g, `Encore ${r.loops}   /   ${waveTitle(waveIndex(r))}`, 2)
  g.result = 'playing'
  return true
}

function health(r: Run, kind: Species, elite: boolean, stage?: SideStage) {
  if (kind === 'press') {
    const weight = r.difficulty === 'road' ? 0.71 : r.difficulty === 'brutal' ? 1.26 : 1
    return cast.press.health * ((1 + 0.42 * escalation(r)) * weight)
  }
  const growth = 1 + Math.min(1.3, r.elapsed / 525) + 0.41 * escalation(r)
  return stage ? stage.health * growth : cast[kind].health * (growth * (elite ? 2.45 : 1))
}
function place(g: Session, p: Point, kind: Species, elite = false, stage?: SideStage) {
  const r = g.run
  const slot = g.foes.find((f) => f.kind === kind && !f.live)
  if (!slot) return false
  const f = enemySlot(p, slot.id, kind)
  f.awake = f.live = true
  f.angle = Math.atan2(g.player.x - p.x, g.player.z - p.z)
  const alt = alternatives[kind]
  if (stage) f.variant = stage.id
  else if (
    alt &&
    (r.wave >= alt[2] || r.loops > 0) &&
    (elite || r.random() < (kind === 'razorwire' ? 0.17 : 0.38))
  )
    f.variant = alt[0]
  f.elite = elite
  f.spawn = stage ? 1.6 : kind === 'press' ? 1.39 : elite ? 1 : 0.52
  f.hp = f.max = health(r, kind, elite, stage)
  f.recovery = stage ? 0.15 : 0.22
  g.foes[f.id] = f
  return f
}
function roomFor(g: Session, p: Point, kind: Species) {
  const radius = cast[kind].r
  return (
    g.run.field.open(p, radius + 0.33) &&
    !g.foes.some((f) => f.live && f.hp > 0 && distance(f, p) < cast[f.kind].r + radius + 0.24)
  )
}
export function challenge(g: Session, emit: Emit) {
  const site = stageUnderfoot(g)
  if (!site) return
  const p = site.deck
  if (!roomFor(g, p, site.kind)) {
    tell(g, 'Clear the hatch', 1)
    return
  }
  const f = place(g, p, site.kind, true, site)
  if (!f) {
    tell(g, 'Thin the crowd', 1)
    return
  }
  site.slot = f.id
  emit('alert', f)
  tell(g, site.name + '   /   ' + site.prize, 1.6)
}

function reinforcement(g: Session, kind: Species, angle: number, range: number, elite = false) {
  const r = g.run
  if (!g.foes.some((f) => !f.live && f.kind === kind)) return false
  const wide = kind === 'press'
  for (let i = 0; i < 18; i++) {
    const a = angle + (i < 4 ? (r.random() - 0.5) * 0.8 : i * 2.39)
    const d = range + (r.random() - 0.5) * 7
    const p = point(g.player.x + Math.sin(a) * d, g.player.z - Math.cos(a) * d)
    if (!roomFor(g, p, kind)) continue
    if (wide && i < 12 && !clear(p, g.player, true)) continue
    if (!r.field.reachable(p, g.player)) continue
    return place(g, p, kind, elite)
  }
  return false
}
function callPress(g: Session, emit: Emit) {
  const r = g.run
  if (!reinforcement(g, 'press', g.yaw, 24)) return
  r.boss = true
  r.spawnTimer = 7
  for (const f of g.foes)
    if (f.live && f.kind !== 'press' && !f.elite && distance(f, g.player) > 17) f.live = false
  const entrance = 2.4
  for (const stage of r.stages) {
    if (stage.slot < 0) continue
    const rival = g.foes[stage.slot]
    // Give the interrupted move its own warning after the entrance.
    if (rival.charge) rival.combo--
    rival.attack = 'claw'
    rival.charge = rival.speed = rival.delay = 0
    rival.recovery = entrance
  }
  r.dangers = r.dangers.filter((b) => b.owner === -1)
  emit('alert', g.player)
  tell(g, 'The Last Press   /   Break its jaws', entrance)
}
const elites = ['snare', 'jaw-heavy', 'reliquary', 'kiln'] as const
function summonElite(g: Session, dir: number, emit: Emit) {
  const r = g.run
  if (r.boss || r.elapsed < r.nextElite) return
  const index = r.endless ? r.loops - 1 + r.wave : Math.floor((r.nextElite - 37) / 55)
  for (let i = 0; i < (r.endless ? elites.length : 1); i++) {
    const kind = elites[(index + i) % elites.length]
    if (reinforcement(g, kind, dir, 18, true)) {
      r.nextElite += r.endless ? waveSeconds : 55
      emit('alert', g.player)
      tell(g, `Elite   /   ${cast[kind].name} carries gold`, 2)
      return
    }
  }
}

const districtEnemies: Species[] = ['razor', 'kiln', 'reliquary', 'snare', 'jaw-heavy']
const undertowGuard = new WeakSet<Run>()
const hookRange = 11

function guardPumpHouse(g: Session, f: Foe) {
  const r = g.run
  if (r.district !== 3 || undertowGuard.has(r)) return
  if (!r.cases.some((c) => c.zone === 3 && c.hidden && c.opened)) return
  const amp = r.amps.find((a) => a.zone === 3)
  if (!amp || distance(g.player, amp) > ampRange) return
  // Keep the normal pack roll. Only move its first Snare if the hook has a clear lane.
  for (const turn of [0, 0.4, -0.4, 0.7, -0.7]) {
    const angle = g.yaw + turn
    const p = point(
      g.player.x + Math.sin(angle) * hookRange,
      g.player.z - Math.cos(angle) * hookRange,
    )
    if (!roomFor(g, p, f.kind) || !r.field.sight(p, g.player, 0.1)) continue
    if (!r.field.reachable(p, g.player)) continue
    f.x = p.x
    f.z = p.z
    f.goal = p
    f.angle = Math.atan2(g.player.x - p.x, g.player.z - p.z)
    f.variant = 'hook'
    undertowGuard.add(r)
    return
  }
}

function packMember(r: Run, wave: Species[], i: number, holding: boolean) {
  if (r.boss) return 'razorwire'
  if (i === 0 && holding) return districtEnemies[r.district]
  return wave[(i + r.pack * 3) % wave.length]
}

function packPlan(g: Session) {
  const r = g.run
  const heat = r.endless ? 1 + 0.1 * r.wave : Math.min(1, r.elapsed / duration)
  const active = g.foes.filter((f) => f.live && f.hp > 0).length
  const max = Math.min(
    62,
    Math.ceil((10 + 35 * heat + 5 * escalation(r)) * difficulties[r.difficulty].count),
  )
  const holding = r.amps.some((a) => a.active && !a.done && distance(a, g.player) <= ampRange)
  const burst = r.pack % 6 === 5
  const count = Math.ceil(
    (r.boss ? 3 : 2 + heat * 7 + (burst ? 6 : 0) + (holding ? 3 : 0)) *
      difficulties[r.difficulty].count,
  )
  const breakTime = (r.pack + 1) % 7 === 0 ? 2.85 : 0
  const interval = r.boss ? 6.5 : (3.45 - heat * 1.72 + breakTime) * (holding ? 0.7 : 1)
  return { count, limit: Math.min(count, max - active), holding, burst, interval }
}

function summon(g: Session, emit: Emit) {
  const r = g.run
  const v = g.motion.velocity
  const facing = Math.hypot(v.x, v.z) > 2 ? Math.atan2(v.x, -v.z) : g.yaw
  const dir = facing + (r.random() - 0.5) * 2.65
  summonElite(g, dir, emit)
  const { count, limit, holding, burst, interval } = packPlan(g)
  const index = waveIndex(r)
  const wave = waves[index][1]
  for (let i = 0; i < limit; i++) {
    const kind = packMember(r, wave, i, holding)
    const front = i === 1 && index > 0
    let angle = dir
    if (burst) angle += (i / count) * 2 * Math.PI
    else if (front) angle = facing + (r.random() - 0.5) * 0.24
    else if (i % 3 === 2 && index > 0) angle += 2.6
    const range = tank(kind) ? 19 : front ? 13 : 18 + (i % 3) * 3
    const foe = reinforcement(g, kind, angle, range)
    if (!foe) reinforcement(g, 'razorwire', angle, 19)
    else if (holding && i === 0 && kind === 'snare') guardPumpHouse(g, foe)
  }
  r.pack++
  r.spawnTimer = interval
}
export function direct(g: Session, dt: number, emit: Emit) {
  const r = g.run
  if (!r.pack) {
    place(g, point(0, 16.5), 'razor')
    place(g, point(4, 10), 'razorwire')
    place(g, point(-5.3, 9), 'razorwire')
    r.pack = 1
    r.spawnTimer = 4.4
    emit('growl', point(0, 16.5), terrain(g.player) + 1.4)
  }
  r.elapsed += dt
  const wave = Math.floor(setTime(r) / waveSeconds)
  if (!r.boss && wave >= waveCount(r)) {
    callPress(g, emit)
    return
  }
  if (wave > r.wave && !r.boss) {
    r.wave = wave
    if (r.endless) r.nextElite = r.setStarted + wave * waveSeconds + eliteDelay
    r.relief = Math.max(2, r.relief)
    tell(g, `Wave ${r.wave + 1}   /   ${waveTitle(waveIndex(r))}`, 2.1)
  }
  r.spawnTimer -= dt
  if (r.spawnTimer <= 0 && !r.relief) summon(g, emit)
}
