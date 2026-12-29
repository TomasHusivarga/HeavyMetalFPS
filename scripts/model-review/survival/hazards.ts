import { clear, distance, type Point, point } from '../house/map.ts'
import type { Emit, Foe, Session } from '../house/rules.ts'
import { burst, explode, hit, hurt } from './damage.ts'
import { terrain } from './land.ts'
import { cast, levelY } from './roster.ts'
import type { Danger } from './run.ts'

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
    })
  }
  emit('slash', f)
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
  const life = (pressPhaseRange - waveStart) / waveSpeed
  g.run.dangers.push({
    kind: 'wave',
    x: f.x,
    z: f.z,
    vx: 0,
    vz: 0,
    age: 0,
    life,
    radius: waveStart,
    damage: 26,
    tick: 0,
    y: terrain(f),
    vy: 0,
    owner: f.id,
  })
  burst(g, 'blast', f, terrain(f) + 0.6, 6, 0.45)
  emit('blast', f)
}
function update(g: Session, d: Danger, dt: number, emit: Emit) {
  d.age += dt
  if (d.age < 0) return true
  const range = distance(d, g.player)
  const shooter = g.foes[d.owner]
  if (d.kind === 'fire') {
    if (!d.tick) explode(g, d, d.radius, d.damage * 1.6, 'support', emit)
    if (d.age >= d.tick) {
      d.tick += 0.4
      for (const f of g.foes)
        if (f.live && f.hp > 0 && distance(f, d) < d.radius && clear(f, d, true))
          hit(g, f, d.damage, 'support', emit, d, false, levelY(f), 0)
    }
  } else if (d.kind === 'spit') {
    const old = point(d.x, d.z),
      height = d.y
    d.x += d.vx * dt
    d.z += d.vz * dt
    d.y += d.vy * dt
    if (!clear(old, d, true, 0, height, d.vy / Math.hypot(d.vx, d.vz)) || d.y < terrain(d)) {
      burst(g, 'spark', d, d.y, 1, 0.2)
      return false
    }
    if (range < 0.83 && d.y < g.y + 0.35 && d.y > terrain(g.player) + g.feet - 0.1) {
      hurt(g, old, d.damage, cast[shooter.kind].name, emit)
      return false
    }
  } else if (d.kind === 'shell' && d.age >= d.life) {
    if (range < d.radius && clear(d, g.player, true)) hurt(g, d, d.damage, 'Mortar salvo', emit)
    burst(g, 'blast', d, terrain(d) + 0.5, d.radius, 0.34)
    emit('blast', d)
  } else if (d.kind === 'wave') {
    d.radius = waveStart + waveSpeed * d.age
    if (!d.tick && Math.abs(range - d.radius) < 0.65 && g.feet < 0.36 && clear(d, g.player, true)) {
      hurt(g, d, d.damage, 'Press shockwave', emit)
      d.tick = 1
    }
  }
  return d.age < d.life
}
export function hazards(g: Session, dt: number, emit: Emit) {
  const list = g.run.dangers
  for (let i = list.length - 1; i >= 0; i--) {
    if (!update(g, list[i], dt, emit)) list.splice(i, 1)
    if (g.run.bossDown || g.result !== 'playing') return
  }
}
