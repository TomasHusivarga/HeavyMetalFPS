import type { Point } from '../house/map.ts'
import { altitude, districtAt, extent, local, road, stream, terrain } from './land.ts'

type Form =
  | 'rail'
  | 'foundation'
  | 'panel'
  | 'door'
  | 'pier'
  | 'gateway'
  | 'amp'
  | 'console'
  | 'drum'
  | 'stack'
  | 'outcrop'
  | 'pylon'
  | 'tank'
  | 'crate'
  | 'stump'
  | 'generator'
  | 'furnace'
  | 'trailer'
export type Solid = Point & {
  w: number
  d: number
  h: number
  y: number
  kind: Form
  zone: number
  face: number
  secret?: number
  drum?: number
  pillar?: boolean
}
export type House = Point & {
  w: number
  d: number
  h: number
  zone: number
  face: number
  chapel: boolean
}
export const solids: Solid[] = []
export const buildings: House[] = []
export const caches: (Point & { zone: number; hidden: boolean })[] = []
export const altars: (Point & { zone: number })[] = []
export const monuments: (Point & {
  zone: number
  heading: number
  height: number
  deck: number
})[] = []
export const stageCover: Solid[] = []
export const pillar = { span: 10, depth: 3, height: 11, foot: 4, tip: 2.4, sides: 9 }
export const gates: Solid[] = []
export const barrels: Point[] = []

function add(p: Point, kind: Form, w: number, d: number, h: number, face = 0) {
  const y = Math.min(
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => altitude(p.x + a * w * 0.5, p.z + b * d * 0.5))),
  )
  const block: Solid = { ...p, kind, w, d, h, y, zone: districtAt(p), face }
  solids.push(block)
  return block
}

function place(zone: number, x: number, z: number, kind: Form, w: number, d: number, h: number) {
  const sideways = zone % 2 === 0
  return add(local(zone, x, z), kind, sideways ? d : w, sideways ? w : d, h, zone)
}

function hall(zone: number, cross: number, out: number, w: number, d: number, chapel: boolean) {
  const center = local(zone, cross, out)
  const side = zone % 2 === 0,
    h = chapel ? 13 : 8
  const b = {
    ...center,
    zone: districtAt(center),
    face: zone,
    w: side ? d : w,
    d: side ? w : d,
    h,
    chapel,
  }
  buildings.push(b)
  const wall = (x: number, z: number, width: number, depth: number, kind: Form = 'panel') =>
    place(zone, cross + x, out + z, kind, width, depth, h)
  const slit = chapel ? 5.5 : 4.6
  for (const s of [-1, 1]) {
    const half = (w - 2 * slit) / 4
    wall(s * (w / 2 - half), -d / 2 + 0.5, half * 2, 1)
    wall(s * (w / 2 - 0.5), -d * 0.27, 1, d * 0.46 - 1)
    wall(s * (w / 2 - 0.5), d * 0.32, 1, d * 0.36 - 1)
    if (s === 1 || zone % 2 === 1)
      place(zone, cross + s * (w / 2 - 3), out - d * 0.26, 'crate', 2.4, 2.1, 1.8)
    if (chapel) {
      wall(s * (w / 2 - 1.6), d * 0.165, 2, 2, 'pier')
      wall(s * (w / 2 - 1.6), -d * 0.14, 2, 2, 'pier')
    }
  }
  if (chapel) {
    const secretId = gates.length
    const span = (w - 4) * 0.5
    wall(0, d / 2 - 0.5, w, 1)
    for (const s of [-1, 1]) wall(s * (span / 2 + 2), d / 2 - 7.5, span, 1)
    const gate = wall(0, d / 2 - 7.5, 4, 1, 'door')
    gate.secret = secretId
    gates.push(gate)
    caches.push({ ...local(zone, cross, out + d / 2 - 4), zone: b.zone, hidden: true })
    altars.push({ ...local(zone, cross, out + 0.5), zone: b.zone })
  } else {
    const span = (w - 5) / 2
    for (const s of [-1, 1]) wall(s * (span / 2 + 2.5), d / 2 - 0.5, span, 1)
    caches.push({ ...local(zone, cross, out + 1.6), zone: b.zone, hidden: false })
  }
}

for (const z of [-1, 1]) {
  add({ x: 0, z: z * (extent + 0.5) }, 'rail', extent * 2 + 2, 1, 3)
  add({ x: z * (extent + 0.5), z: 0 }, 'rail', 1, extent * 2, 3)
}

for (const side of [-1, 1]) {
  add({ x: side * 13, z: -27 }, 'amp', 7, 6, 14)
  add({ x: side * 20, z: -24 }, 'amp', 5, 5, 9)
  add({ x: side * 24, z: 15 }, 'pylon', 4.6, 4.6, 17)
  add({ x: side * 15, z: 31 }, 'amp', 4.2, 3.8, 6)
  add({ x: side * 34, z: -6 }, 'trailer', 6, 16, 5.6)
  add({ x: side * 11, z: 1 + 4 * side }, 'crate', 3.3, 2.4, 1.8)
  add({ x: side * 32, z: 34 }, 'generator', 6, 4, 3.3)
  barrels.push({ x: side * 7.9, z: 5 + 4 * side }, { x: side * 25, z: -19 })
}
caches.push({ x: -36, z: -19, zone: 0, hidden: false }, { x: 31, z: 28, zone: 0, hidden: false })

const accents: Form[][] = [
  [],
  ['furnace', 'stack', 'tank'],
  ['pylon', 'outcrop', 'generator'],
  ['tank', 'generator', 'stack'],
  ['stump', 'outcrop', 'pier'],
]
function monument(zone: number, cross: number) {
  const foundation = place(zone, cross, 124, 'foundation', 36, 18, 4)
  const deck = foundation.y + foundation.h
  const height = terrain(foundation) + foundation.h - 0.05
  const origin = local(zone, cross, 124 - [0, 33, 35.4, 31, 0][zone])
  monuments.push({ ...origin, zone, heading: -(zone - 1) * Math.PI * 0.5, height, deck })

  // The touring sets overhang the plinth. Only shots can reach their raised steelwork.
  function box(y: number, z: number, width: number, h: number, depth: number) {
    const offset = local(zone, 0, -z)
    stageCover.push({
      ...foundation,
      x: origin.x + offset.x,
      z: origin.z + offset.z,
      y: height + y - h / 2,
      w: zone % 2 ? width : depth,
      d: zone % 2 ? depth : width,
      h,
    })
  }
  if (zone === 1) {
    box(-0.5, -34, 29.8, 3.4, 17)
    box(1.25, -34, 29.6, 0.35, 16.8)
    box(7.3, -40, 12, 12, 4)
  } else if (zone === 2) {
    box(1, -34, 29.4, 4, 16)
    box(3, -34, 29.6, 0.33, 16.3)
    box(3.32, -34, 29.7, 0.32, 16.5)
    box(6, -34, 14, 5.5, 10)
    box(8.85, -34, 15, 0.53, 11)
    box(9.21, -34, 15.2, 0.25, 11.2)
  } else if (zone === 3) {
    box(0.38, -34, 29.6, 2.4, 16.8)
    box(1.65, -34, 29.8, 0.32, 17)
    box(1.88, -34, 29.6, 0.16, 16.8)
    box(10.1, -38, 23, 18, 7)
  } else {
    for (const x of [-pillar.depth, pillar.depth])
      for (const z of [-pillar.span, pillar.span])
        stageCover.push({
          ...foundation,
          pillar: true,
          x: origin.x + x,
          z: origin.z + z,
          y: deck,
          w: pillar.foot * 2,
          d: pillar.foot * 2,
          h: height + pillar.height - deck,
        })
  }
}

for (const zone of [1, 2, 3, 4]) {
  const outpost = zone === 1 ? -31 : zone === 2 ? 30 : zone === 3 ? -26 : 29
  const hand = Math.sign(outpost)
  monument(zone, -outpost)
  hall(zone, outpost, 112, zone === 4 ? 30 : 36, 34, true)
  hall(zone, -hand * 98, 132, 24, 24, false)
  hall(zone, hand * road.offset, zone === 2 ? 80 : 81, 21, 19, false)
  const kit = accents[zone]
  for (const s of [-1, 1]) {
    for (const [k, out] of [48, 70, 95, 129, 148].entries()) {
      const x = (k === 2 ? 58 : k === 3 ? 66 : 34 + 11 * k) * s
      place(zone, x, out, kit[(k + zone + (s > 0 ? 1 : 0)) % 3], 6, 6, 5 + ((k + zone) % 4) * 2)
    }
    place(zone, s * 18, 53, 'gateway', 4, 4, 13)
    place(zone, s * 8, 146, kit[1], 5, 6, 8)
  }
  place(zone, -hand * 13, 91, 'crate', 4, 2.6, 1.6)
  place(zone, -hand * 43, 83, 'trailer', 7, 14, 6)
  place(zone, hand * 54, 114, 'pylon', 3.6, 3.6, 14)
  place(zone, -hand * 79, 126, 'crate', 3.8, 3, 2.5)
  barrels.push(
    local(zone, hand * 8, 65),
    local(zone, -hand * 19, 99),
    local(zone, outpost + 5, 101),
  )
}

export const overlaps = (a: Point, b: { x: number; z: number; w: number; d: number }, r: number) =>
  Math.abs(a.x - b.x) < b.w * 0.5 + r && Math.abs(a.z - b.z) < b.d * 0.5 + r
const roll = stream(9632)
const avoid = [...buildings, ...solids]
const approaches = buildings
  .filter((b) => b.chapel)
  .map((b) => {
    const shift = local(b.face, 0, -30)
    const [w, d] = b.face % 2 ? [11, 28] : [28, 11]
    return { x: b.x + shift.x, z: b.z + shift.z, w, d }
  })
for (let i = 0; i < 1300; i++) {
  const p = { x: Math.round((roll() - 0.5) * 306), z: Math.round((roll() - 0.5) * 306) }
  const zone = districtAt(p)
  if (!zone || Math.abs(p.x) < 5 || Math.abs(p.z) < 5 || avoid.some((b) => overlaps(p, b, 7.8)))
    continue
  if (barrels.some((b) => Math.hypot(p.x - b.x, p.z - b.z) < 6)) continue
  const r = roll(),
    kind: Form = r < 0.25 ? 'outcrop' : r < 0.37 ? 'crate' : accents[zone][Math.floor(roll() * 3)]
  const width = kind === 'stump' ? 3 : kind === 'crate' ? 3.4 : 4 + roll() * 3
  const h = kind === 'crate' ? 1.9 : kind === 'outcrop' ? 3 + roll() * 5 : 6 + roll() * 8
  const fuel = roll() < 0.3
  if (approaches.some((lane) => overlaps(p, lane, width * 0.5))) continue
  avoid.push(add(p, kind, width, width, h))
  if (fuel && Math.abs(terrain(p) - altitude(p.x + width * 0.5 + 2, p.z)) < 0.2)
    barrels.push({ x: p.x + width * 0.5 + 2, z: p.z })
}
