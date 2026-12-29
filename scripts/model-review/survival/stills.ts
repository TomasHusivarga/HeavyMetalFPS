import type { Vec } from './castings'
import { local } from './land.ts'
import type { Piece } from './props'
import { solids } from './venues.ts'

type Still = Omit<Piece, 'roll'>

const scale = '#ab9780'
const oxide = '#ae5032'
const verdigris = '#6fc2a1'

function outlets(w: number, d: number, h: number, smoke: boolean) {
  const r = Math.min(w, d) * (smoke ? 0.165 : 0.33)
  return (smoke ? [-1, 1] : [0]).map((side) => ({
    x: side * w * 0.21,
    z: side * d * 0.14,
    top: side === -1 ? h * 0.86 : h,
    r,
    throat: r * 0.89,
  }))
}

export function cinderFlues() {
  const mouths: { x: number; y: number; z: number; radius: number }[] = []
  for (const b of solids) {
    if (b.kind !== 'stack' || (b.zone || b.face) !== 1) continue
    const [w, d] = b.face && b.face % 2 === 0 ? [b.d, b.w] : [b.w, b.d]
    for (const { x, z, top, throat } of outlets(w, d, b.h, true)) {
      const offset = local(b.face || 1, x, -z)
      mouths.push({ x: b.x + offset.x, y: b.y + top, z: b.z + offset.z, radius: throat })
    }
  }
  return mouths
}

function exchanger({ k, s, w, d, h, accent }: Still, smoke: boolean) {
  const { box, pipe } = k
  const shoulder = h * (smoke ? 0.62 : 0.8)
  box(s.steel, 0, shoulder / 2, 0, w * 0.88, shoulder, d * 0.88, '#885043')
  box(s.chain, 0, shoulder - 0.17, 0, w, 0.36, d, scale)
  for (const side of [-1, 1]) {
    const z = side * d
    const x = side * w
    box(s.grate, 0, shoulder * 0.55, z * 0.44, w * 0.64, shoulder * 0.58, 0.16, '#ab7b62')
    box(s.grate, x * 0.44, shoulder * 0.55, 0, 0.16, shoulder * 0.58, d * 0.64, '#ab7b62')
    box(s.lamp, 0, shoulder * 0.68, z * 0.455, w * 0.59, 0.09, 0.09, accent)
    box(s.lamp, x * 0.455, shoulder * 0.68, 0, 0.09, 0.09, d * 0.59, accent)
    for (const offset of [-0.42, 0.42]) {
      box(s.steel, x * 0.42, shoulder / 2, d * offset, 0.15 * w, shoulder, 0.15 * d, oxide)
    }
    for (const rib of [-0.22, 0, 0.22]) {
      box(s.chain, w * rib, shoulder * 0.56, z * 0.46, 0.18, shoulder * 0.64, 0.06 * d)
      box(s.chain, x * 0.46, shoulder * 0.56, d * rib, 0.06 * w, shoulder * 0.64, 0.18)
    }
  }
  for (const { x, z, top, r, throat } of outlets(w, d, h, smoke)) {
    const flare = shoulder + (top - shoulder) * 0.35
    pipe(s.steel, [x, shoulder, z], [x, flare, z], r * 1.34, r, oxide, 10, false)
    pipe(s.chain, [x, flare, z], [x, top - 0.15, z], r, r, scale, 10, false)
    pipe(s.steel, [x, top - 0.26, z], [x, top, z], r, r * 1.13, scale, 10, false)
    pipe(s.steel, [x, top, z], [x, top - 0.12, z], r * 1.13, throat, oxide, 10, false)
    pipe(s.coal, [x, top - 0.12, z], [x, top - 0.38, z], throat, throat, '#ffffff', 10)
  }
}

function pump({ k, s, w, d, h, accent }: Still, smoke: boolean) {
  const { box, pipe } = k
  const r = Math.min(w, d) * 0.455
  const shoulder = h * (smoke ? 0.67 : 0.79)
  const neck = shoulder + h * 0.1
  const tide = Math.min(2.15, shoulder * 0.49)
  pipe(s.chain, [0, 0.65, 0], [0, tide, 0], r, r, '#779478', 12, false)
  pipe(s.steel, [0, tide, 0], [0, shoulder, 0], r, r, '#75a69a', 12, false)
  pipe(s.steel, [0, shoulder, 0], [0, neck, 0], r, r * 0.49, verdigris, 12, false)
  for (const y of [tide, shoulder])
    pipe(s.chain, [0, y - 0.13, 0], [0, y + 0.1, 0], r * 1.06, r * 1.06, scale, 12)

  for (const side of [-1, 1]) {
    const corner = side * r * 0.86
    const y = shoulder * 0.79
    const elbow: Vec = [corner, y, corner]
    pipe(s.steel, [corner, 0.7, corner], elbow, r * 0.16, r * 0.16, verdigris, 8, false)
    pipe(s.steel, elbow, [corner * 0.55, y, corner * 0.55], r * 0.16, r * 0.16, verdigris, 8)
    for (const at of [tide, y]) {
      const start: Vec = [corner, at - r * 0.13, corner]
      const end: Vec = [corner, at + r * 0.13, corner]
      pipe(s.bronze, start, end, r * 0.215, r * 0.215, '#e8cea3', 8)
      pipe(
        s.chain,
        [corner, at - 0.055, corner],
        [corner, at + 0.055, corner],
        r * 0.23,
        r * 0.23,
        scale,
        8,
        false,
      )
    }
    box(s.chain, corner * 0.85, tide, corner * 0.85, r * 0.54, 0.19, r * 0.54)
  }
  pipe(s.steel, [0, neck, 0], [0, h - 0.21, 0], r * 0.49, r * 0.34, scale, 12)
  pipe(s.chain, [0, h - 0.27, 0], [0, h, 0], r * 0.42, r * 0.42, scale, 10)
  const y = (tide + shoulder) / 2
  const z = r + 0.09
  const radius = Math.min(r * 0.46, (shoulder - tide) * 0.33)
  const gauge = (shoulder - tide) * 0.68
  box(s.chain, 0, y, -r, 0.67, gauge + 0.28, 0.23)
  box(s.coal, 0, y, -r - 0.12, 0.46, gauge, 0.06)
  box(s.lamp, 0, y - gauge * 0.14, -r - 0.151, 0.19, gauge * 0.67, 0.03, accent)
  for (let i = -2; i <= 2; i++)
    box(
      s.steel,
      0.12,
      y + i * gauge * 0.18,
      -r - 0.17,
      i === 0 ? 0.34 : 0.22,
      0.042,
      0.022,
      '#fff2e4',
    )
  pipe(s.bronze, [0, y, r - 0.15], [0, y, z + 0.09], 0.22, 0.15, scale)
  k.ring(s.steel, 0, y, z, radius, 0.09, oxide, 10)
  box(s.steel, 0, y, z, radius * 2, 0.12, 0.12, oxide)
  box(s.steel, 0, y, z, 0.12, radius * 2, 0.12, oxide)
}

export function still(piece: Still, smoke: boolean): void {
  const { k, s, w, d, zone } = piece
  k.box(s.chain, 0, 0.43, 0, w, 0.86, d)
  if (zone === 3) pump(piece, smoke)
  else exchanger(piece, smoke)
}
