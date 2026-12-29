import type { Point } from '../house/map.ts'
import type { Field } from './field.ts'
import { altitude, extent, terrain } from './land.ts'
import { type Actor, cast, levelY } from './roster.ts'
import type { Solid } from './venues.ts'

export type StudImpact = Point & {
  wall: Solid
  y: number
  body: Point
  dx: number
  dz: number
  slope: number
  distance: number
  depth: number
}

const reach = 4
const minIncidence = 0.6
const tolerance = 1e-6

function backingDepth(wall: Solid, height: number) {
  switch (wall.kind) {
    case 'amp':
      return 0.42
    case 'crate':
    case 'rail':
    case 'panel':
    case 'door':
    case 'pier':
    case 'foundation':
    case 'generator':
    case 'furnace':
      return 0.1
    case 'pylon':
      return height <= 1.33 ? 0.1 : 0
    case 'gateway':
      return height <= 4.12 ? 0.22 : 0
    case 'trailer': {
      // Only the cargo box spans the full length above both axles.
      const turned = wall.face && wall.face % 2 === 0
      const dx = turned ? 0 : wall.w / 2 - 0.25
      const dz = turned ? wall.d / 2 - 0.25 : 0
      const ground = Math.max(
        altitude(wall.x + dx, wall.z + dz),
        altitude(wall.x - dx, wall.z - dz),
      )
      return wall.y + height >= ground + 1.98 ? 0.22 : 0
    }
    default:
      return 0
  }
}

// Field shot traces omit targetable drums. Test the actual cylinder along the muzzle path.
function drumBlocks(field: Field, from: Point, y: number, shot: StudImpact) {
  const { dx, dz, slope } = shot
  const length = Math.hypot(shot.x - from.x, shot.z - from.z)
  const span = 8 // near() includes five metres beyond each cell.
  for (let t = 0; t < length; t += span) {
    const mid = t + Math.min(span, length - t) / 2
    for (const drum of field.near({ x: from.x + dx * mid, z: from.z + dz * mid })) {
      if (drum.kind !== 'drum' || !field.solid(drum)) continue
      const x = drum.x - from.x,
        z = drum.z - from.z
      const along = x * dx + z * dz
      const chord = (drum.w / 2) ** 2 - (x * dz - z * dx) ** 2
      if (chord < 0) continue
      const half = Math.sqrt(chord)
      const start = Math.max(0, along - half),
        end = Math.min(length, along + half)
      if (start > end) continue
      const a = y + slope * start,
        b = y + slope * end
      if (Math.min(a, b) <= drum.y + drum.h && Math.max(a, b) >= drum.y) return true
    }
  }
  return false
}

type WallHit = Point & { y: number; dx: number; dz: number; distance: number }

function restingPoint(wall: Solid, hit: WallHit, f: Actor, r: number) {
  const { dx, dz, distance } = hit
  if (hit.y < wall.y || hit.y > wall.y + wall.h - 0.15) return
  const x = wall.x - hit.x,
    z = wall.z - hit.z
  const side = Math.abs(x * Math.sign(dx) - wall.w / 2) < tolerance
  if (!side && Math.abs(z * Math.sign(dz) - wall.d / 2) >= tolerance) return
  const normal = Math.abs(side ? dx : dz)
  if (normal < minIncidence) return
  if ((side ? wall.d / 2 - Math.abs(z) : wall.w / 2 - Math.abs(x)) < r) return
  const travel = distance - r / normal
  if (travel < -tolerance) return
  const body = { x: f.x + dx * travel, z: f.z + dz * travel }
  if (
    side ? Math.abs(body.z - wall.z) + r > wall.d / 2 : Math.abs(body.x - wall.x) + r > wall.w / 2
  )
    return
  const depth = backingDepth(wall, hit.y - wall.y)
  if (depth) return { body, depth: depth / normal }
}

export function studImpact(
  field: Field,
  f: Actor,
  from: Point,
  y: number,
  targetY = levelY(f),
): StudImpact | undefined {
  if (f.elite || f.variant !== 'base' || !['razorwire', 'snare', 'razor'].includes(f.kind)) return
  const r = cast[f.kind].r
  if (Math.max(Math.abs(from.x), Math.abs(from.z)) > extent || y <= terrain(from)) return
  if (!field.open(f, r)) return
  const range = Math.hypot(f.x - from.x, f.z - from.z)
  if (range < tolerance) return
  const dx = (f.x - from.x) / range,
    dz = (f.z - from.z) / range
  const slope = (targetY - y) / range
  const hit = field.trace(from, dx, dz, range + reach + tolerance, 0, y, slope)
  const distance = hit - range
  if (distance < r - tolerance || distance > reach) return
  const anchor = {
    x: from.x + dx * hit,
    z: from.z + dz * hit,
    y: y + slope * hit,
    dx,
    dz,
    distance,
  }
  if (anchor.y < terrain(anchor) + 0.3) return
  for (const wall of field.near(anchor)) {
    if (!field.solid(wall)) continue
    const contact = restingPoint(wall, anchor, f, r)
    if (!contact) continue
    const { body, depth } = contact
    if (!field.open(body, r) || !field.sight(f, body, r)) continue
    const shot = { ...anchor, wall, body, slope, depth }
    if (!drumBlocks(field, from, y, shot)) return shot
  }
}
