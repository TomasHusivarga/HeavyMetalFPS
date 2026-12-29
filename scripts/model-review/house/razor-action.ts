import { clear, elevation, type Point } from './map.ts'
import type { Foe, Game } from './rules.ts'

export const cleaver = { windup: 0.43, rush: 0.17, recovery: 0.86 }
const bashDrop = 0.8
export const clamp = (v: number) => Math.max(0, Math.min(1, v))
export function ease(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export function strike(f: Foe) {
  const t = f.charge
    ? cleaver.rush - f.charge
    : f.recovery
      ? cleaver.rush + cleaver.recovery - f.recovery
      : -1
  const raise = ease(-cleaver.windup, -0.085, t)
  const reach = ease(0, cleaver.rush, t)
  const sweep = ease(cleaver.rush, cleaver.rush + 0.164, t)
  const relax = ease(cleaver.rush + 0.26, cleaver.rush + cleaver.recovery, t)
  const active = raise * (1 - relax)
  return {
    active,
    draw: active * (1 - reach),
    strike: active * reach * (1 - sweep),
    cut: active * sweep,
    lean: active * (1 - 2 * reach),
  }
}

// Skull and shoulder offsets measured on the posed Razor, in metres relative to the hips.
function anatomy(f: Foe) {
  const { lean, draw, cut } = strike(f)
  const duck = 0.25 * (draw + cut) + (f.speed > 3 ? 0.16 : f.speed ? 0.108 : 0)
  const side = 0.11 + 0.34 * f.arm * lean
  const front = 0.651 - 0.08 * draw + 0.127 * cut
  const c = Math.cos(f.angle),
    s = Math.sin(f.angle)
  return {
    x: f.x + c * side + s * front,
    z: f.z + c * front - s * side,
    brow: 1.91 - duck,
    shoulder: 1.81 - duck,
  }
}

export function traceRazor(
  g: Game,
  f: Foe,
  dx: number,
  dz: number,
  slope: number,
  limit: number,
  melee: boolean,
) {
  const head = anatomy(f)
  const height = g.y - elevation(f)
  const offset = (p: Point) => (p.x - g.player.x) * -dz + (p.z - g.player.z) * dx
  const depth = (p: Point) => (p.x - g.player.x) * dx + (p.z - g.player.z) * dz
  const d = depth(head)
  const edge = offset(head)
  const rise = (height + slope * d - head.brow) / Math.hypot(1, slope)
  if (
    !melee &&
    d > 0 &&
    d < limit &&
    (edge / 0.318) ** 2 + (rise / 0.19) ** 2 <= 1 &&
    clear(g.player, head, g.power, 0, g.y, slope)
  )
    return { range: d, edge, headshot: true }

  const range = depth(f)
  // The downward swing reaches below the eye ray even at point-blank range.
  const y = height + (melee && g.run ? Math.min(-bashDrop, slope * range) : slope * range)
  const width = melee ? 1 : g.weapon === 'jaw' ? 0.56 : 0.64 + range * 0.044
  if (
    range <= 0 ||
    range >= limit ||
    Math.abs(offset(f)) > width ||
    y < 0 ||
    y > (melee ? 2.32 : head.shoulder)
  )
    return
  const visible = melee ? clear(g.player, f, g.power) : clear(g.player, f, g.power, 0, g.y, slope)
  if (visible) return { range, edge: offset(f), headshot: false }
}
