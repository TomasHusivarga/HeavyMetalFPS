import type { Point } from '../house/map.ts'

export const extent = 160
export const districts = [
  { title: 'The Pit', accent: '#ffb139', relic: 'Backstage', name: 'House of Teeth' },
  { title: 'Cinder Works', accent: '#ff6426', relic: 'Hot Wax', name: 'The Cutting Room' },
  { title: 'Rime Station', accent: '#68dfff', relic: 'White Noise', name: 'Radio Chapel' },
  { title: 'The Undertow', accent: '#a2ee6f', relic: 'Blackwater', name: 'The Pump House' },
  { title: 'Bone Orchard', accent: '#f786ae', relic: 'Bloodwood', name: 'The Ossuary' },
]
export const centre = { x: 0, z: 0 }
export const bearings = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const
export const districtAt = ({ x, z }: Point) =>
  Math.max(Math.abs(x), Math.abs(z)) < 56
    ? 0
    : Math.abs(x) > Math.abs(z)
      ? x > 0
        ? 2
        : 4
      : z > 0
        ? 3
        : 1
export function local(zone: number, cross: number, outbound: number): Point {
  const [a, b] = bearings[zone - 1]
  return { x: a * outbound - b * cross, z: b * outbound + a * cross }
}

const saturate = (n: number) => Math.max(0, Math.min(1, n))
export const road = {
  offset: 9,
  approach: [57, 74],
  exit: [102, 120],
  undertow: [89, 103],
} as const

function bend(out: number, [start, end]: readonly [number, number]) {
  const t = saturate((out - start) / (end - start))
  return t * t * (3 - 2 * t)
}

export function roadPoint(zone: number, out: number) {
  const route = zone === 3 ? road.undertow : road.exit
  const turn = bend(out, road.approach) * (1 - bend(out, route))
  return local(zone, (zone % 2 ? -1 : 1) * road.offset * turn, out)
}

export const gradients = [-68, -44, 44, 68] as const
export function altitude(x: number, z: number) {
  return (
    5 * saturate((x - 44) / 24) -
    3 * saturate((-44 - x) / 24) +
    6 * saturate((-44 - z) / 24) -
    4 * saturate((z - 44) / 24)
  )
}
export const terrain = (p: Point) => altitude(p.x, p.z)

export function regions({ x, z }: Point) {
  const edge = Math.max(Math.abs(x), Math.abs(z))
  const t = saturate((edge - 38) / 39)
  const across = saturate(0.5 + (Math.abs(x) - Math.abs(z)) / 46)
  return [
    1 - t,
    z < 0 ? t * (1 - across) : 0,
    x > 0 ? t * across : 0,
    z > 0 ? t * (1 - across) : 0,
    x < 0 ? t * across : 0,
  ]
}

export function terrainHit(
  p: Point,
  dx: number,
  dz: number,
  eye: number,
  slope: number,
  limit: number,
) {
  const cuts = [limit]
  for (const cut of gradients) {
    const tx = (cut - p.x) / dx,
      tz = (cut - p.z) / dz
    if (tx > 0 && tx < limit) cuts.push(tx)
    if (tz > 0 && tz < limit) cuts.push(tz)
  }
  cuts.sort((a, b) => a - b)
  let dist = 0,
    height = eye - terrain(p)
  for (const end of cuts) {
    const above = eye + slope * end - altitude(p.x + dx * end, p.z + dz * end)
    if (above <= 0) {
      const hit = dist + ((end - dist) * height) / (height - above || 1)
      return Math.max(Math.abs(p.x + dx * hit), Math.abs(p.z + dz * hit)) <= extent ? hit : limit
    }
    dist = end
    height = above
  }
  return limit
}

export function stream(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}
