import { distance, type Point, point } from '../house/map.ts'
import type { Emit, Foe, Session } from '../house/rules.ts'
import { railLines, railReach } from './champion-lanes.ts'
import { burst, explode, hit, hurt } from './damage.ts'
import { terrain } from './land.ts'
import { cast, enemyName, levelY } from './roster.ts'
import type { Danger } from './run.ts'
import { warningSeconds } from './warning.ts'

export const pressPhaseRange = 32
const waveSpeed = 11
const waveStart = 1

export function shootFan(g: Session, f: Foe, n: number, emit: Emit) {
  const r = g.run
  const pace = f.kind === 'press' ? 12 : 10.7
  for (let i = 0; i < n; i++) {
    const a = f.angle + (i - (n - 1) * 0.5) * 0.24
    const x = Math.sin(a) * pace,
      z = Math.cos(a) * pace
    const p = { x: f.x, z: f.z }
    r.dangers.push({
      ...p,
      kind: 'spit',
      vx: x,
      vz: z,
      age: 0,
      life: 3.1,
      radius: 0.4,
      damage: 14,
      tick: 0,
      y: levelY(f),
      vy: ((g.y - 0.57 - levelY(f)) * pace) / Math.max(3, distance(f, g.player)),
      owner: f.id,
      attacker: enemyName(f),
    })
  }
  emit('slash', f)
}
export function shootRails(g: Session, f: Foe, emit: Emit) {
  const pace = 18
  for (const p of railLines(g, f)) {
    g.run.dangers.push({
      kind: 'spit',
      x: p.x,
      z: p.z,
      y: p.y,
      vx: p.dx * pace,
      vz: p.dz * pace,
      vy: p.slope * pace,
      age: 0,
      life: railReach / pace,
      radius: 0.4,
      damage: 18,
      tick: 0,
      owner: f.id,
      attacker: enemyName(f),
    })
  }
  emit('rails', f)
}

function shell(g: Session, f: Foe, p: Point, life: number, radius: number, damage: number) {
  if (!g.run.field.open(p, 0.01)) return
  g.run.dangers.push({
    kind: 'shell',
    x: p.x,
    z: p.z,
    vx: f.x,
    vz: f.z,
    age: 0,
    life,
    radius,
    damage,
    tick: 0,
    y: levelY(f) + 0.8,
    vy: 0,
    owner: f.id,
  })
}
export function bombard(g: Session, f: Foe, emit: Emit) {
  const cluster = f.variant === 'cluster'
  const n = f.kind === 'press' ? 6 : cluster ? 5 : f.elite ? 4 : 2
  const dx = Math.cos(f.angle),
    dz = -Math.sin(f.angle)
  for (let i = 0; i < n; i++) {
    const behind = cluster && i > 2
    const side = (behind ? 0.61 : Math.ceil(i / 2)) * (i % 2 === 0 ? 1 : -1) * 3.9
    const row = behind ? 4.7 : 0
    shell(
      g,
      f,
      point(f.mark.x + dx * side + dz * row, f.mark.z + dz * side - dx * row),
      1.25 + i * 0.12,
      cluster ? 3.14 : 3.8,
      22,
    )
  }
  emit('alert', f)
}
export function stomp(g: Session, f: Foe, emit: Emit) {
  const hammer = f.variant === 'hammer'
  const life = ((hammer ? 15 : pressPhaseRange) - waveStart) / waveSpeed
  g.run.dangers.push({
    kind: 'wave',
    x: f.x,
    z: f.z,
    vx: 0,
    vz: 0,
    age: 0,
    life,
    radius: waveStart,
    damage: hammer ? 22 : 26,
    attacker: hammer ? enemyName(f) : 'Press shockwave',
    tick: 0,
    y: terrain(f),
    vy: 0,
    owner: f.id,
  })
  burst(g, 'blast', f, terrain(f) + 0.6, 6, 0.45)
  emit('blast', f)
}
function burn(g: Session, d: Danger, emit: Emit) {
  if (!d.tick) explode(g, d, d.radius, d.damage * 1.6, 'support', emit)
  if (d.age < d.tick || g.run.bossDown) return
  d.tick += 0.4
  for (const f of g.foes)
    if (f.live && f.hp > 0 && distance(f, d) < d.radius && g.run.field.sight(f, d))
      hit(g, f, d.damage, 'support', emit, d, false, levelY(f), 0)
}

const spitReach = 0.83
function crossesSuit(g: Session, d: Danger, dx: number, dz: number, slope: number, travel: number) {
  const x = g.player.x - d.x,
    z = g.player.z - d.z
  const side = x * dz - z * dx
  if (Math.abs(side) >= spitReach) return false
  // Check height only along the part of the flight inside the suit's footprint.
  const along = x * dx + z * dz
  const half = Math.sqrt(spitReach ** 2 - side ** 2)
  const start = Math.max(0, along - half),
    end = Math.min(travel, along + half)
  if (start >= end) return false
  const a = d.y + slope * start,
    b = d.y + slope * end
  return Math.min(a, b) < g.y + 0.35 && Math.max(a, b) > terrain(g.player) + g.feet - 0.1
}

function fly(g: Session, d: Danger, dt: number, emit: Emit) {
  const speed = Math.hypot(d.vx, d.vz)
  const dx = d.vx / speed,
    dz = d.vz / speed,
    slope = d.vy / speed
  const limit = speed * dt
  const travel = g.run.field.trace(d, dx, dz, limit, 0, d.y, slope)
  if (crossesSuit(g, d, dx, dz, slope, travel)) {
    hurt(g, d, d.damage, d.attacker ?? cast[g.foes[d.owner].kind].name, emit)
    return false
  }
  d.x += dx * travel
  d.z += dz * travel
  d.y += slope * travel
  if (travel < limit) {
    burst(g, 'spark', d, d.y, 1, 0.2)
    return false
  }
  return d.age < d.life
}

function rushedFromBlast(g: Session, d: Danger, dt: number) {
  const v = g.motion.velocity
  const before = point(g.player.x - v.x * dt, g.player.z - v.z * dt)
  return distance(d, before) < d.radius && g.run.field.sight(d, before)
}

function mortar(g: Session, d: Danger, dt: number, emit: Emit) {
  const r = g.run
  const m = g.motion
  const impact = d.age >= d.life
  const exposed = !r.evadedMortar && !r.shield && g.hurt <= 0.14
  const rushing = exposed && m.dashed
  if (!impact && (!rushing || d.life - d.age > warningSeconds)) return
  const inside = distance(d, g.player) < d.radius
  if (rushing && (!inside || (impact && m.dash)) && rushedFromBlast(g, d, dt)) d.rushedClear = true
  if (!impact) return
  const clear = (inside || d.rushedClear) && r.field.sight(d, g.player)
  if (clear && exposed && d.rushedClear && (!inside || m.dash)) r.evadedMortar = true
  if (inside && clear) {
    const previous = g.hurt
    hurt(g, d, d.damage, 'Mortar salvo', emit)
    if (g.hurt > previous) r.mortarHits++
  }
  burst(g, 'blast', d, terrain(d) + 0.5, d.radius, 0.34)
  emit('blast', d)
}

function update(g: Session, d: Danger, dt: number, emit: Emit) {
  d.age += dt
  if (d.age < 0) return true
  if (d.kind === 'fire') burn(g, d, emit)
  else if (d.kind === 'spit') return fly(g, d, dt, emit)
  else if (d.kind === 'shell') mortar(g, d, dt, emit)
  else if (d.kind === 'wave') {
    d.radius = waveStart + waveSpeed * Math.min(d.age, d.life)
    if (
      !d.tick &&
      Math.abs(distance(d, g.player) - d.radius) < 0.65 &&
      g.feet < 0.36 &&
      g.run.field.sight(d, g.player)
    ) {
      hurt(g, d, d.damage, d.attacker ?? 'Press shockwave', emit)
      d.tick = 1
    }
  }
  return d.age < d.life
}
export function hazards(g: Session, dt: number, emit: Emit) {
  const list = g.run.dangers
  // Resolve support before hostile impacts, even if a newer salvo was added after the fire.
  for (const friendly of [true, false]) {
    for (let i = list.length - 1; i >= 0; i--) {
      if ((list[i].kind === 'fire') !== friendly) continue
      if (!update(g, list[i], dt, emit)) list.splice(i, 1)
      if (g.run.bossDown || g.result !== 'playing') return
    }
  }
}
