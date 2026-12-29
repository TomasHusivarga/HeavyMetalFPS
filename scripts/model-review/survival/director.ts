import { clear, distance, point, type Point } from '../house/map.ts'
import type { Emit, Session } from '../house/rules.ts'
import { terrain } from './land.ts'
import { tell } from './rewards.ts'
import { alternatives, cast, enemySlot, type Species, tank } from './roster.ts'
import { difficulties, duration, waveSeconds } from './run.ts'

const waves: [string, Species[]][] = [
  ['First blood', ['razor', 'razorwire', 'snare', 'razorwire']],
  ['Cut the wire', ['razorwire', 'razorwire', 'razorwire', 'snare', 'reliquary']],
  ['Body check', ['jaw-heavy', 'razor', 'snare', 'razorwire']],
  ['Lock and key', ['reliquary', 'snare', 'razorwire', 'razorwire', 'razor']],
  ['Into the furnace', ['kiln', 'razorwire', 'snare', 'razor', 'razorwire']],
  ['Steel rain', ['reliquary', 'razorwire', 'razorwire', 'kiln', 'razorwire', 'snare']],
  ['The hook', ['snare', 'razor', 'snare', 'jaw-heavy', 'razorwire']],
  ['Red sky', ['razorwire', 'razorwire', 'reliquary', 'razorwire', 'kiln']],
  ['The crush', ['jaw-heavy', 'snare', 'razor', 'razorwire', 'kiln', 'snare']],
  ['Cold iron', ['reliquary', 'snare', 'razorwire', 'jaw-heavy', 'razor']],
  ['Stage dive', ['razorwire', 'razorwire', 'razorwire', 'snare', 'kiln']],
  ['Last call', ['kiln', 'razorwire', 'jaw-heavy', 'razor', 'snare', 'reliquary', 'razorwire']],
]
export const waveTitle = (index: number) => waves[index % waves.length][0]
function place(g: Session, p: Point, kind: Species, elite = false) {
  const r = g.run
  const slot = g.foes.find((f) => f.kind === kind && !f.live)
  if (!slot) return false
  const f = enemySlot(p, slot.id, kind)
  f.awake = f.live = true
  f.angle = Math.atan2(g.player.x - p.x, g.player.z - p.z)
  const alt = alternatives[kind]
  if (
    alt &&
    (r.wave >= alt[2] || r.loops > 0) &&
    (elite || r.random() < (kind === 'razorwire' ? 0.17 : 0.38))
  )
    f.variant = alt[0]
  f.elite = elite
  f.spawn = kind === 'press' ? 1.39 : elite ? 1 : 0.52
  const growth = 1 + Math.min(1.3, r.elapsed / 525) + 0.41 * r.loops
  f.hp = f.max =
    cast[kind].health *
    (kind === 'press'
      ? (1 + 0.42 * r.loops) *
        (r.difficulty === 'road' ? 0.71 : r.difficulty === 'brutal' ? 1.26 : 1)
      : growth * (elite ? 2.45 : 1))
  f.recovery = 0.22
  g.foes[f.id] = f
  return true
}
function reinforcement(g: Session, kind: Species, angle: number, range: number, elite = false) {
  const r = g.run
  if (!g.foes.some((f) => !f.live && f.kind === kind)) return false
  const wide = kind === 'press'
  for (let i = 0; i < 18; i++) {
    const a = angle + (i < 4 ? (r.random() - 0.5) * 0.8 : i * 2.39)
    const d = range + (r.random() - 0.5) * 7
    const p = point(g.player.x + Math.sin(a) * d, g.player.z - Math.cos(a) * d)
    if (!r.field.open(p, cast[kind].r + 0.33)) continue
    if (
      g.foes.some(
        (f) => f.live && f.hp > 0 && distance(f, p) < cast[f.kind].r + cast[kind].r + 0.24,
      )
    )
      continue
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
  r.dangers = r.dangers.filter((b) => b.owner === -1)
  emit('alert', g.player)
  tell(g, 'The Last Press   /   Break its jaws', 2.4)
}
function summon(g: Session, emit: Emit) {
  const r = g.run
  const v = g.motion.velocity
  const facing = Math.hypot(v.x, v.z) > 2 ? Math.atan2(v.x, -v.z) : g.yaw
  const dir = facing + (r.random() - 0.5) * 2.65
  if (r.elapsed >= r.nextElite && !r.boss) {
    const kind = (['jaw-heavy', 'reliquary', 'kiln', 'snare'] as const)[
      Math.floor((r.nextElite - 37) / 55) % 4
    ]
    if (reinforcement(g, kind, dir, 18, true)) {
      r.nextElite += 55
      emit('alert', g.player)
      tell(g, 'Elite   /   ' + cast[kind].name + ' carries gold', 2)
    }
  }
  const wave = waves[r.wave % waves.length][1]
  const heat = Math.min(1, r.elapsed / duration)
  const active = g.foes.filter((f) => f.live && f.hp > 0).length
  const max = Math.min(
    62,
    Math.ceil((10 + 35 * heat + 5 * r.loops) * difficulties[r.difficulty].count),
  )
  const holding = r.amps.some((a) => a.active && !a.done && distance(a, g.player) < 10)
  const burst = r.pack % 6 === 5
  const count = Math.ceil(
    (r.boss ? 3 : 2 + heat * 7 + (burst ? 6 : 0) + (holding ? 3 : 0)) *
      difficulties[r.difficulty].count,
  )
  const native: Species = (['razor', 'kiln', 'reliquary', 'snare', 'jaw-heavy'] as const)[
    r.district
  ]
  for (let i = 0; i < Math.min(count, max - active); i++) {
    const k = (i + r.pack * 3) % wave.length
    const kind: Species = r.boss ? 'razorwire' : !i && holding ? native : wave[k]
    const angle = burst
      ? dir + (i / count) * 2 * Math.PI
      : i === 1 && r.wave > 0
        ? facing + (r.random() - 0.5) * 0.24
        : dir + (i % 3 === 2 && r.wave > 0 ? 2.6 : 0)
    if (
      !reinforcement(
        g,
        kind,
        angle,
        tank(kind) ? 19 : i === 1 && r.wave > 0 ? 13 : 18 + (i % 3) * 3,
      )
    )
      reinforcement(g, 'razorwire', angle, 19)
  }
  r.pack++
  const breakTime = r.pack % 7 === 0 ? 2.85 : 0
  r.spawnTimer = r.boss ? 6.5 : (3.45 - heat * 1.72 + breakTime) * (holding ? 0.7 : 1)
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
  if (!r.boss && r.elapsed >= duration) {
    callPress(g, emit)
    return
  }
  const wave = Math.min(waves.length - 1, Math.floor(r.elapsed / waveSeconds))
  if (wave > r.wave && !r.boss) {
    r.wave = wave
    r.relief = Math.max(2, r.relief)
    tell(g, 'Wave ' + (r.wave + 1) + '   /   ' + waveTitle(r.wave), 2.1)
  }
  r.spawnTimer -= dt
  if (r.spawnTimer <= 0 && !r.relief) summon(g, emit)
}
