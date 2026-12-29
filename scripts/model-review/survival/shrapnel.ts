import type { Contact } from './damage.ts'
import type { Field } from './field.ts'
import { altitude, stream, terrain } from './land.ts'
import type { Solid } from './venues.ts'

export const shardLifetime = 3.2
export const shardLimit = 96
const gravity = 24
const contactTolerance = 1e-8
const fragments = [
  ['shell', 0.42, -1.6, 5.2, 4.3],
  ['plate', 0.36, 3.2, 6.4, 5.6],
  ['joint', 0.24, 0.6, 8.3, 3.7],
  ['tooth', 0.19, -6.8, 6.3, 6.2],
  ['plate', 0.25, -4.1, 7.6, 3.1],
  ['tooth', 0.17, 6.4, 5.8, 4.8],
] as const

export type Shard = {
  shape: (typeof fragments)[number][0]
  scale: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  yaw: number
  pitch: number
  roll: number
  spin: number
  age: number
  bounced: boolean
  settled: boolean
}

export function spawnShrapnel(p: Contact, height: number): Shard[] {
  const random = stream(p.x * 73856093 + p.z * 19349663 + height * 83492791)
  const horizontal = 1 / Math.hypot(1, p.slope)
  return fragments.map(([shape, scale, side, speed, lift]) => {
    const forward = speed * horizontal * (0.9 + random() * 0.2)
    const across = side + p.side * 1.4 + random() - 0.5
    return {
      shape,
      scale,
      x: p.x,
      y: height,
      z: p.z,
      vx: forward * p.dx - across * p.dz,
      vy: lift + forward * p.slope + random(),
      vz: forward * p.dz + across * p.dx,
      yaw: Math.atan2(p.dx, p.dz) + random(),
      pitch: random() * Math.PI,
      roll: random() * Math.PI,
      spin: (Math.sign(side) * (2.6 + random())) / scale,
      age: 0,
      bounced: false,
      settled: false,
    }
  })
}

type Impact = (piece: Shard, speed: number) => void
type MovingShard = Shard & { support?: Solid }

function land(p: MovingShard, floor: number, onImpact?: Impact, support?: Solid) {
  p.y = floor
  const r = p.scale / 2
  const gx = support ? 0 : (altitude(p.x + r, p.z) - altitude(p.x - r, p.z)) / p.scale
  const gz = support ? 0 : (altitude(p.x, p.z + r) - altitude(p.x, p.z - r)) / p.scale
  const length = Math.hypot(gx, 1, gz)
  const speed = (p.vx * gx + p.vz * gz - p.vy) / length
  if (speed <= 0) return
  if (speed < 2) {
    p.settled = true
    if (support?.drum !== undefined || support?.secret !== undefined) p.support = support
    p.vx = p.vy = p.vz = p.spin = 0
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    p.pitch = -Math.atan(gx * s + gz * c)
    p.roll = Math.atan((gx * c - gz * s) * Math.cos(p.pitch))
    return
  }
  // Retain more speed along the surface than away from it.
  const impulse = ((0.54 + 0.29) * speed) / length
  p.vx = p.vx * 0.54 - gx * impulse
  p.vy = p.vy * 0.54 + impulse
  p.vz = p.vz * 0.54 - gz * impulse
  p.spin *= 0.47
  if (!p.bounced && p.scale >= 0.26) onImpact?.(p, speed)
  p.bounced = true
}

function slabEntry(offset: number, half: number, delta: number) {
  if (Math.abs(offset) > half + Math.abs(delta)) return Infinity
  if (Math.abs(offset) >= half - contactTolerance && offset * delta <= 0) return Infinity
  return delta ? (offset - Math.sign(delta) * half) / delta : -Infinity
}

function sweep(p: Shard, field: Field, dt: number, dy: number, base: number) {
  const dx = p.vx * dt,
    dz = p.vz * dt,
    radius = p.scale / 2
  let travel = 1
  let face: 'x' | 'z' | undefined
  let support: Solid | undefined
  // The movement grid includes live drums and has five metres of padding per cell.
  for (const b of field.near(p)) {
    const x = b.x - p.x,
      z = b.z - p.z,
      w = b.w / 2 + radius,
      d = b.d / 2 + radius,
      top = b.y + b.h + base
    // Intersect the horizontal slabs and the lid over the same fraction of the tick.
    const tx = slabEntry(x, w, dx)
    if (tx > travel || Math.min(p.y, p.y + dy) > top) continue
    const tz = slabEntry(z, d, dz)
    const ty = dy < 0 ? (top - p.y) / dy : -Infinity
    const enter = Math.max(tx, tz, ty)
    if (
      enter < -contactTolerance ||
      enter > travel ||
      Math.abs(x - enter * dx) > w + contactTolerance ||
      Math.abs(z - enter * dz) > d + contactTolerance ||
      p.y + enter * dy > top + contactTolerance ||
      !field.solid(b)
    )
      continue
    travel = Math.max(0, enter)
    support = enter === ty ? b : undefined
    face = tx >= tz ? 'x' : 'z'
  }
  p.x += travel * dx
  p.z += travel * dz
  if (face && !support) {
    if (face === 'x') p.vx *= -0.32
    else p.vz *= -0.32
    p.spin *= -0.6
  }
  return support
}

function fly(p: MovingShard, field: Field, dt: number, onImpact?: Impact) {
  const base = p.scale * 0.15
  const dy = (p.vy - gravity * dt * 0.5) * dt
  const support = sweep(p, field, dt, dy, base)
  p.y += dy
  p.vy -= gravity * dt
  p.yaw += p.spin * dt * 0.31
  p.pitch += p.spin * dt
  p.roll += p.spin * dt * 0.67
  const floor = terrain(p) + base
  if (support && support.y + support.h + base > floor)
    land(p, support.y + support.h + base, onImpact, support)
  else if (p.y <= floor) land(p, floor, onImpact)
}

function unsupported(p: MovingShard, field: Field) {
  if (!p.support || field.solid(p.support)) return false
  p.support = undefined
  p.settled = false
  return true
}

export function stepShrapnel(pieces: Shard[], field: Field, dt: number, onImpact?: Impact) {
  if (dt <= 0) return
  let count = 0
  for (const p of pieces) {
    p.age += dt
    if (p.age >= shardLifetime) continue
    if (!p.settled || unsupported(p, field)) fly(p, field, dt, onImpact)
    pieces[count++] = p
  }
  pieces.length = count
}
