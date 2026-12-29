import type { Field } from '../survival/field.ts'
import { altitude } from '../survival/land.ts'
import type { Layout } from '../tour/types.ts'

export let field: Field | undefined
export function useField(value?: Field) {
  field = value
}
export let chapter: Layout | undefined
export type Point = { x: number; z: number }
export const point = (x: number, z: number) => ({ x, z })
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const breaker = point(0, -3)
const stageLift = point(0, -16)
export let lift = stageLift
export const liftX = 3.9,
  liftZ = 2.9
export const liftDrop = (exit: number) => Math.min(1, Math.max(0, exit - 1.1)) * 1.15
export const onLift = (p: Point, r = 0) =>
  !field && Math.abs(p.x - lift.x) <= liftX - r && Math.abs(p.z - lift.z) <= liftZ - r
export const gantry = { edge: 10, back: -9, front: 11, rise: 2.1, run: 6 }
export function elevation({ x, z }: Point) {
  if (field) return altitude(x, z)
  if (chapter) return 0
  const { edge, back, front, rise, run } = gantry
  return x < edge ? 0 : rise * Math.max(0, Math.min(1, (front - z) / run, (z - back) / run))
}
const opening = [
  point(0, 19),
  point(-13, 0),
  point(13, -1),
  point(-6, -11),
  point(6, -11),
  point(-10, 9),
  point(13, 9),
]
const stock = [
  [-12, 10, 'health'],
  [13, 3, 'shells'],
  [5, -6, 'shells'],
  [-5, -6, 'health'],
  [14, -16, 'secret'],
  [-3, 11, 'shells'],
] as const
function block(x: number, z: number, w: number, d: number, h: number, kind: string) {
  return { x, z, w, d, h, kind }
}
const house = [
  block(0, -19.5, 34, 1, 16, 'wall'),
  block(0, 30.5, 9, 1, 16, 'wall'),
  ...[-1, 1].flatMap((s) => [
    block(10 * s, 19.5, 12, 1, 16, 'wall'),
    block(4.5 * s, 25, 1, 11, 16, 'wall'),
  ]),
  block(0, -3, 1.55, 1, 1.72, 'switch'),
  block(-13.65, 5, 4.4, 2.7, 2.65, 'freight'),
  block(-9, -2.5, 4.4, 2.8, 2.65, 'freight'),
  block(gantry.edge, 1, 0.22, gantry.front - gantry.back, gantry.rise, 'rail'),
  block(9, 5, 2, 1.5, 1.45, 'wing'),
  block(5.6, -2.4, 2.2, 1.6, 1.5, 'case'),
  block(-5.8, 12, 2.6, 1.6, 1.45, 'case'),
  block(6.7, 10, 2.2, 1.65, 1.36, 'case'),
  block(-1.85, 25, 2.2, 1.2, 1.05, 'desk'),
  ...[-1, 1].flatMap((s) => [
    block(16.5 * s, 0, 1, 38, 16, 'wall'),
    block(s * 5, 5, 6, 1.5, 1.45, 'barrier'),
    block(s * 7, -16, 6, 4, 8, 'tower'),
    block(s * 12.7, -11.65, 3.8, 1.3, 2.6, 'case'),
  ]),
]
const barrier = block(0, 5, 4, 1.5, 1.45, 'gate')
export let spawns = opening
export let supplies: ReadonlyArray<readonly [number, number, 'secret' | 'health' | 'shells']> =
  stock
export let fixed = house
export let gate = barrier
let closed = [...fixed, gate]
export const walls = (power: boolean) => (power ? fixed : closed)
export type Block = typeof gate
const contactTolerance = 1e-8
export function move(p: Point, dx: number, dz: number, r: number, power: boolean) {
  slide(p, 'x', dx, r, power)
  slide(p, 'z', dz, r, power)
}
function slide(p: Point, axis: 'x' | 'z', delta: number, r: number, power: boolean) {
  if (!delta) return
  const other = axis === 'x' ? 'z' : 'x'
  let next = p[axis] + delta
  for (const b of field?.near(p) ?? walls(power)) {
    if (field && 'secret' in b && typeof b.secret === 'number' && field.broken.has(b.secret))
      continue
    const width = (axis === 'x' ? b.w : b.d) / 2 + r,
      span = (axis === 'x' ? b.d : b.w) / 2 + r
    if (
      p[other] <= b[other] - span + contactTolerance ||
      p[other] >= b[other] + span - contactTolerance
    )
      continue
    const near = b[axis] - width,
      far = b[axis] + width
    if (delta > 0 && p[axis] <= near + contactTolerance) next = Math.min(next, near)
    else if (delta < 0 && p[axis] >= far - contactTolerance) next = Math.max(next, far)
  }
  p[axis] = next
}
function surfaceHit(p: Point, dx: number, dz: number, y: number, slope: number) {
  const { edge, back, front, rise, run } = gantry
  let near = 0,
    far = 50
  for (const [offset, rate] of [
    [p.x - edge, dx],
    [p.z - back, dz],
    [front - p.z, -dz],
    [rise - y, -slope],
    [((p.z - back) * rise) / run - y, (dz * rise) / run - slope],
    [((front - p.z) * rise) / run - y, (-dz * rise) / run - slope],
  ]) {
    if (rate > 0) near = Math.max(near, -offset / rate)
    else if (rate < 0) far = Math.min(far, -offset / rate)
    else if (offset < 0) return 50
  }
  return near <= far ? near : 50
}
export function ray(
  p: Point,
  dx: number,
  dz: number,
  power: boolean,
  r = 0,
  eye?: number,
  slope = 0,
) {
  if (field) return field.trace(p, dx, dz, 65, r, eye, slope)
  const y = eye ?? 1
  let hit = eye === undefined || chapter ? 50 : surfaceHit(p, dx, dz, y, slope)
  for (const b of walls(power)) {
    const a = (b.x - b.w / 2 - r - p.x) / (dx || 1e-10),
      c = (b.x + b.w / 2 + r - p.x) / (dx || 1e-10)
    const d = (b.z - b.d / 2 - r - p.z) / (dz || 1e-10),
      e = (b.z + b.d / 2 + r - p.z) / (dz || 1e-10)
    if (b.kind === 'rail' && eye !== undefined) continue
    const height = b.kind === 'wall' ? 1.08 : b.h
    const t = Math.max(0, Math.min(a, c), Math.min(d, e), slope < 0 ? (height - y) / slope : 0)
    if (t <= Math.min(Math.max(a, c), Math.max(d, e)) && (slope < 0 || y + t * slope <= height))
      hit = Math.min(hit, t)
  }
  return hit
}
export function clear(a: Point, b: Point, power: boolean, r = 0, eye?: number, slope = 0) {
  if (field) return field.sight(a, b, r, eye, slope)
  const d = distance(a, b) || 0.001
  return ray(a, (b.x - a.x) / d, (b.z - a.z) / d, power, r, eye, slope) >= d
}
function routes(power: boolean) {
  const nodes = walls(power)
    .flatMap((b) =>
      [-1, 1].flatMap((i) =>
        [-1, 1].map((j) => point(b.x + i * (b.w / 2 + 0.77), b.z + j * (b.d / 2 + 0.77))),
      ),
    )
    .filter(
      (p) =>
        Math.abs(p.x) < (chapter ? 21.5 : 15.5) &&
        p.z > (chapter ? -23.5 : -18.5) &&
        p.z < 29.5 &&
        walls(power).every(
          (b) => Math.abs(p.x - b.x) > b.w / 2 + 0.6 || Math.abs(p.z - b.z) > b.d / 2 + 0.6,
        ),
    )
  const cost = nodes.map((a) =>
    nodes.map((b) => (clear(a, b, power, 0.54) ? distance(a, b) : Infinity)),
  )
  for (let k = 0; k < nodes.length; k++)
    for (const row of cost)
      for (let j = 0; j < nodes.length; j++) row[j] = Math.min(row[j], row[k] + cost[k][j])
  return { nodes, cost }
}
let graphs = [routes(false), routes(true)]

export function chooseMap(level?: Layout) {
  if (chapter === level) return
  chapter = level
  lift = level?.lift ?? stageLift
  spawns = level?.spawns ?? opening
  supplies = level?.supplies ?? stock
  gate = level ? { ...level.gate, kind: 'gate' } : barrier
  fixed = level
    ? [
        block(0, -24.5, 46, 1, 1.08, 'wall'),
        block(0, 30.5, 46, 1, 1.08, 'wall'),
        ...[-1, 1].map((side) => block(22.5 * side, 3, 1, 54, 1.08, 'wall')),
        ...level.terminals.map((t) => block(t.x, t.z, 1.55, 1, 1.72, 'switch')),
        ...level.blocks,
      ]
    : house
  closed = [...fixed, gate]
  graphs = [routes(false), routes(true)]
}
export function chase(a: Point, b: Point, power: boolean) {
  if (field) return field.course(a, b)
  b = { ...b }
  for (const wall of walls(power)) {
    const x = b.x - wall.x,
      z = b.z - wall.z
    const dx = wall.w / 2 + 0.56 - Math.abs(x),
      dz = wall.d / 2 + 0.56 - Math.abs(z)
    if (dx <= 0 || dz <= 0) continue
    if (dx < dz) b.x += Math.sign(x) * dx
    else b.z += Math.sign(z) * dz
  }
  if (clear(a, b, power, 0.4999)) return b
  const { nodes, cost } = graphs[Number(power)]
  let best = Infinity,
    goal = b
  const ends = nodes.map((n) => (clear(n, b, power, 0.4999) ? distance(n, b) : Infinity))
  nodes.forEach((n, i) => {
    if (!clear(a, n, power, 0.4999)) return
    const length = distance(n, a) + Math.min(...ends.map((end, j) => end + cost[i][j]))
    if (distance(a, n) > 0.28 && length < best) {
      best = length
      goal = n
    }
  })
  return goal
}
