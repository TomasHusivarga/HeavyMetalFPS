export type Point = { x: number; z: number }
export const point = (x: number, z: number) => ({ x, z })
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const breaker = point(0, -3)
export const lift = point(0, -16)
export const liftX = 3.9,
  liftZ = 2.9
export const liftDrop = (exit: number) => Math.min(1, Math.max(0, exit - 1.1)) * 1.15
export const onLift = (p: Point, r = 0) =>
  Math.abs(p.x - lift.x) <= liftX - r && Math.abs(p.z - lift.z) <= liftZ - r
export const spawns = [
  point(0, 19),
  point(-11, 1),
  point(11, -1),
  point(-6, -11),
  point(6, -11),
  point(-10, 9),
  point(10, 9),
]
export const supplies = [
  [-12, 6, 'shells'],
  [12, 6, 'health'],
  [5, -6, 'shells'],
  [-5, -6, 'health'],
  [14, -16, 'secret'],
  [-3, 11, 'shells'],
] as const
function block(x: number, z: number, w: number, d: number, h: number, kind: string) {
  return { x, z, w, d, h, kind }
}
export const fixed = [
  block(0, -19.5, 34, 1, 16, 'wall'),
  block(0, 30.5, 9, 1, 16, 'wall'),
  ...[-1, 1].flatMap((s) => [
    block(10 * s, 19.5, 12, 1, 16, 'wall'),
    block(4.5 * s, 25, 1, 11, 16, 'wall'),
  ]),
  block(0, -3, 1.55, 1, 2.4, 'switch'),
  ...[-1, 1].flatMap((s) => [
    block(16.5 * s, 0, 1, 38, 16, 'wall'),
    block(s * 5, 5, 6, 1.5, 1.45, 'barrier'),
    block(s * 8, -3, 2.6, 6, 4.4, 'tower'),
    block(s * 10, 12, 3, 2, 1.9, 'case'),
    block(s * 7, -16, 6, 4, 8, 'tower'),
    block(s * 12.7, -11.65, 3.8, 1.3, 2.6, 'case'),
  ]),
]
export const gate = block(0, 5, 4, 1.5, 1.45, 'gate')
const closed = [...fixed, gate]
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
  for (const b of walls(power)) {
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
export function ray(p: Point, dx: number, dz: number, power: boolean, r = 0, y = 1, slope = 0) {
  let hit = 50
  for (const b of walls(power)) {
    const a = (b.x - b.w / 2 - r - p.x) / (dx || 1e-10),
      c = (b.x + b.w / 2 + r - p.x) / (dx || 1e-10)
    const d = (b.z - b.d / 2 - r - p.z) / (dz || 1e-10),
      e = (b.z + b.d / 2 + r - p.z) / (dz || 1e-10)
    const height = b.kind === 'wall' ? 1.08 : b.h
    const t = Math.max(0, Math.min(a, c), Math.min(d, e), slope < 0 ? (height - y) / slope : 0)
    if (t <= Math.min(Math.max(a, c), Math.max(d, e)) && (slope < 0 || y + t * slope <= height))
      hit = Math.min(hit, t)
  }
  return hit
}
export function clear(a: Point, b: Point, power: boolean, r = 0, y = 1, slope = 0) {
  const d = distance(a, b) || 0.001
  return ray(a, (b.x - a.x) / d, (b.z - a.z) / d, power, r, y, slope) >= d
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
        Math.abs(p.x) < 15.5 &&
        p.z > -18.5 &&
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
const graphs = [routes(false), routes(true)]
export function chase(a: Point, b: Point, power: boolean) {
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
