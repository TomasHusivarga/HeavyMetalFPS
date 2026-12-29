import type { Point } from '../house/map.ts'
import { altitude, extent, terrainHit } from './land.ts'
import { gates, overlaps, pillar, type Solid, solids, stageCover } from './venues.ts'

const cell = 10,
  count = (2 * extent) / cell
const bucket = (x: number) => Math.max(0, Math.min(count - 1, Math.floor((x + extent) / cell)))
const bins = Array.from({ length: count ** 2 }, () => [] as Solid[])
const stride = 2,
  side = (extent * 2) / stride
const offset = (v: number) => Math.min(side - 1, Math.max(0, Math.floor((v + extent) / stride)))
const index = (x: number, z: number) => offset(x) + side * offset(z)
const coord = (i: number) => stride * (i + 0.5) - extent
const spot = (k: number) => ({ x: coord(k % side), z: coord(Math.floor(k / side)) })
function register(b: Solid, grid = bins) {
  for (let x = bucket(b.x - b.w * 0.5 - 5); x <= bucket(b.x + b.w * 0.5 + 5); x++)
    for (let z = bucket(b.z - b.d * 0.5 - 5); z <= bucket(b.z + b.d * 0.5 + 5); z++)
      grid[x + z * count].push(b)
}
// Match the level panels and continuous chain cap in props.backstop.
const panelSpacing = 8,
  railWidth = 8.1,
  railHeight = 2.88
for (const b of solids) {
  if (b.kind !== 'rail') {
    register(b)
    continue
  }
  for (let cross = -extent + panelSpacing / 2; cross < extent; cross += panelSpacing) {
    const panel = b.w > b.d ? { ...b, x: cross, w: railWidth } : { ...b, z: cross, d: railWidth }
    register({ ...panel, y: altitude(panel.x, panel.z), h: railHeight })
  }
}
const shotBins = bins.map((bin) => bin.slice())
for (const b of stageCover) register(b, shotBins)
const near = (p: Point) => bins[bucket(p.x) + count * bucket(p.z)]
// Match slide() in house/map.ts. Flush contact allows retreat and tangential movement.
const contactTolerance = 1e-8
const legal = (p: Point, r: number) =>
  Math.max(Math.abs(p.x), Math.abs(p.z)) <= extent - r + contactTolerance

// Outward normals of the Bone Orchard pipe faces after the stage turn.
const pillarFaces = Array.from({ length: pillar.sides }, (_, i) => {
  const angle = ((2 * i + 1) * Math.PI) / pillar.sides
  return { x: -Math.cos(angle), z: Math.sin(angle) }
})
const inset = Math.cos(Math.PI / pillar.sides)

function stageEntry(
  b: Solid,
  px: number,
  pz: number,
  x: number,
  z: number,
  r: number,
  eye: number,
  slope: number,
  start: number,
  end: number,
) {
  const top = b.y + b.h
  if (slope > 0) {
    start = Math.max(start, (b.y - eye) / slope)
    end = Math.min(end, (top - eye) / slope)
  } else if (slope < 0) {
    start = Math.max(start, (top - eye) / slope)
    end = Math.min(end, (b.y - eye) / slope)
  } else if (eye < b.y || eye > top) return Infinity
  if (start > end) return Infinity
  if (!b.pillar) return start
  const taper = ((pillar.foot - pillar.tip) * inset) / b.h
  const radius = pillar.foot * inset + r - (eye - b.y) * taper
  for (const n of pillarFaces) {
    const gap = radius + px * n.x + pz * n.z
    const rate = x * n.x + z * n.z + slope * taper
    if (rate < 0) start = Math.max(start, gap / rate)
    else if (rate > 0) end = Math.min(end, gap / rate)
    else if (gap < 0) return Infinity
    if (start > end) return Infinity
  }
  return start
}

function entryDistance(
  b: Solid,
  p: Point,
  x: number,
  z: number,
  r: number,
  eye: number | undefined,
  slope: number,
) {
  const px = b.x - p.x,
    pz = b.z - p.z,
    hx = b.w * 0.5 + r,
    hz = b.d * 0.5 + r
  if (
    (Math.abs(px) >= hx - contactTolerance && px * x <= 0) ||
    (Math.abs(pz) >= hz - contactTolerance && pz * z <= 0)
  )
    return Infinity
  const a = (px - hx) / x,
    c = (px + hx) / x,
    d = (pz - hz) / z,
    e = (pz + hz) / z
  const top = b.y + b.h
  const start = Math.max(0, Math.min(a, c), Math.min(d, e))
  const end = Math.min(Math.max(a, c), Math.max(d, e))
  if (start > end) return Infinity
  if (eye === undefined) return start
  if (b.kind === 'foundation') return stageEntry(b, px, pz, x, z, r, eye, slope, start, end)
  if (slope < 0) {
    const hit = Math.max(start, (top - eye) / slope)
    return hit > end ? Infinity : hit
  }
  return eye + start * slope > top ? Infinity : start
}

export function battlefield() {
  const broken = new Set<number>()
  function solid(b: { secret?: number }) {
    return b.secret === undefined || !broken.has(b.secret)
  }
  function open(p: Point, r: number) {
    return legal(p, r) && near(p).every((b) => !solid(b) || !overlaps(p, b, r - contactTolerance))
  }
  function trace(
    p: Point,
    x: number,
    z: number,
    limit: number,
    r: number,
    eye?: number,
    slope = 0,
  ) {
    // Cardinal yaw can leave a tiny sine or cosine pointing into a touching wall.
    if (Math.abs(x) <= Number.EPSILON) x = 0
    if (Math.abs(z) <= Number.EPSILON) z = 0
    let hit = eye === undefined ? limit : terrainHit(p, x, z, eye, slope, limit)
    const grid = eye === undefined ? bins : shotBins
    const span = Math.max(0.5, 9.9 - 2 * r) / Math.max(0.001, Math.abs(x), Math.abs(z))
    let previous: Solid[] | undefined
    for (let t = 0; t < hit; t += span) {
      const mid = t + Math.min(span, hit - t) * 0.5
      const candidates = grid[bucket(p.x + x * mid) + count * bucket(p.z + z * mid)]
      if (candidates === previous) continue
      previous = candidates
      for (const b of candidates) {
        if (!solid(b)) continue
        hit = Math.min(hit, entryDistance(b, p, x, z, r, eye, slope))
      }
    }
    return hit
  }
  function sight(a: Point, b: Point, r = 0, eye?: number, slope = 0) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      dist = Math.hypot(dx, dz) || 0.001
    return trace(a, dx / dist, dz / dist, dist, r, eye, slope) >= dist - 1e-6
  }
  const blocked = new Uint8Array(side ** 2)
  const next = new Int32Array(side ** 2)
  const todo = new Int32Array(side ** 2)
  let origin = -1
  function bake() {
    for (let k = 0; k < blocked.length; k++) blocked[k] = open(spot(k), 0.62) ? 0 : 1
    origin = -1
  }
  function breach(id: number) {
    if (!gates[id] || broken.has(id)) return false
    broken.add(id)
    bake()
    return true
  }
  bake()
  function closest(p: Point) {
    const cell = index(p.x, p.z)
    if (!blocked[cell]) return cell
    let nearest = cell,
      dist = 1000
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        const k = index(p.x + a * stride, p.z + b * stride)
        if (blocked[k]) continue
        const candidate = spot(k)
        const d = (candidate.x - p.x) ** 2 + (candidate.z - p.z) ** 2
        if (d < dist && sight(p, candidate, 0.49)) {
          nearest = k
          dist = d
        }
      }
    return nearest
  }
  function flood(goal: Point) {
    const seed = closest(goal)
    if (seed === origin) return
    origin = seed
    next.fill(-1)
    next[seed] = seed
    todo[0] = seed
    let size = 1
    for (let i = 0; i < size; i++) {
      const k = todo[i],
        x = k % side
      if (x && next[k - 1] < 0 && !blocked[k - 1]) {
        next[k - 1] = k
        todo[size++] = k - 1
      }
      if (x !== side - 1 && next[k + 1] < 0 && !blocked[k + 1]) {
        next[k + 1] = k
        todo[size++] = k + 1
      }
      if (k >= side && next[k - side] < 0 && !blocked[k - side]) {
        next[k - side] = k
        todo[size++] = k - side
      }
      if (k < next.length - side && next[k + side] < 0 && !blocked[k + side]) {
        next[k + side] = k
        todo[size++] = k + side
      }
    }
  }
  function course(a: Point, goal: Point) {
    if (sight(a, goal, 0.499)) return goal
    flood(goal)
    let k = closest(a)
    let dest = spot(k)
    for (let n = 0; n < 6 && next[k] >= 0 && k !== origin; n++) {
      k = next[k]
      const q = spot(k)
      if (!sight(a, q, 0.499)) break
      dest = q
    }
    return dest
  }
  function reachable(p: Point, goal: Point) {
    flood(goal)
    return next[closest(p)] >= 0
  }
  return { near, solid, open, trace, sight, course, broken, breach, reachable }
}
export type Field = ReturnType<typeof battlefield>
