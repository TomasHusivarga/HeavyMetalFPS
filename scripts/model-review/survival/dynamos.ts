import { Matrix, type Scene } from '@babylonjs/core'
import type { Champion } from './b-sides.ts'
import { blower, powerTrailer } from './backstage.ts'
import { ironworks, type Vec } from './castings.ts'
import { sceneryClock } from './motion.ts'
import type { Piece } from './props'
import { solids } from './venues.ts'

type Machine = Omit<Piece, 'roll'>

const brass = '#ffe0a6'
const rim = '#e6d6c3'

const hubHeight = 0.56
const fanRadius = (d: number, h: number) => Math.min(d * 0.36, h * 0.28)

function blades(scene: Scene, s: Machine['s']) {
  const k = ironworks(scene)
  for (let i = 0; i < 7; i++) {
    const blade = (angle: number, reach: number, inset: number): Vec => {
      const a = (i * 2 * Math.PI) / 7 + angle
      return [-inset, Math.cos(a) * reach, Math.sin(a) * reach]
    }
    k.quad(
      s.steel,
      blade(0, 0.19, 0.065),
      blade(0.34, 0.91, 0.062),
      blade(0.98, 0.84, 0.028),
      blade(0.56, 0.19, 0.026),
      rim,
      0.52,
      0.31,
    )
  }
  return k.finish('Impellers')[0]
}

function generatorMounts() {
  const fans: { mount: Matrix; speed: number; world: Matrix }[] = []
  for (const b of solids) {
    if (b.kind !== 'generator' && b.kind !== 'furnace') continue
    const alongZ = b.face && b.face % 2 === 0
    const half = (alongZ ? b.d : b.w) / 2
    const r = fanRadius(alongZ ? b.w : b.d, b.h)
    const speed = (b.kind === 'furnace' ? 3.1 : 2.4) / r
    for (const side of [-1, 1]) {
      const x = alongZ ? 0 : side
      const z = alongZ ? side : 0
      const mount = Matrix.Scaling(1, r, r).multiply(Matrix.RotationY(Math.atan2(-z, x)))
      mount.setTranslationFromFloats(b.x + x * half, b.y + b.h * hubHeight, b.z + z * half)
      fans.push({ mount, speed: side * speed, world: mount.clone() })
    }
  }
  return fans
}

function mounts() {
  const fans = generatorMounts()
  const trailer = solids.find(powerTrailer)
  if (!trailer) return fans
  for (const side of [-1, 1]) {
    const mount = Matrix.Scaling(side, blower.radius, side * blower.radius)
    mount.setTranslationFromFloats(
      trailer.x + side * (trailer.w / 2 - blower.inset),
      trailer.y + blower.y,
      trailer.z + blower.z,
    )
    fans.push({ mount, speed: side * 2.35, world: mount.clone() })
  }
  return fans
}

export function rotors(scene: Scene, s: Machine['s']) {
  const mesh = blades(scene, s)
  const fans = mounts()
  const matrices = new Float32Array(fans.length * 16)
  for (let i = 0; i < fans.length; i++) fans[i].mount.copyToArray(matrices, i * 16)
  mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
  mesh.alwaysSelectAsActiveMesh = true
  const clock = sceneryClock()
  const spin = Matrix.Identity()
  let last = 0
  return (now: number) => {
    const time = clock(now)
    if (last === time) return
    last = time
    for (let i = 0; i < fans.length; i++) {
      const fan = fans[i]
      Matrix.RotationXToRef(time * fan.speed, spin)
      spin.multiplyToRef(fan.mount, fan.world)
      mesh.thinInstanceSetMatrixAt(i, fan.world, false)
    }
    mesh.thinInstanceBufferUpdated('matrix')
  }
}

function impeller({ k, s, w, h, d, accent }: Machine, side: number, dark: boolean) {
  const x = side * w * 0.5
  const y = h * hubHeight
  const r = fanRadius(d, h)
  const axle = (inset: number): Vec => [x - side * inset, y, 0]
  k.box(s.coal, x - side * 0.09, y, 0, 0.03, r * 2.06, r * 2.06)
  k.pipe(s.bronze, axle(0.098), axle(0.015), r * 1.08, r * 0.94, brass, 12, false)
  k.pipe(
    dark ? s.steel : s.lamp,
    axle(0.075),
    axle(0.021),
    r * 0.34,
    r * 0.23,
    dark ? '#403938' : accent,
    8,
    false,
  )
  k.pipe(s.steel, axle(0.022), axle(0), r * 0.25, r * 0.18, rim, 6)
  if (h > d * 1.4) {
    const service = y - r * 1.1 - h * 0.16
    k.box(s.chain, x - side * 0.07, h * 0.14 + service / 2, 0, 0.07, service, d * 0.48)
    k.box(s.steel, x - side * 0.04, h * 0.14 + service * 0.72, 0, 0.08, 0.13, d * 0.31, rim)
  }
}

function firebox({ k, s, w, h, d, accent }: Machine, side: number, narrow: boolean) {
  const width = w * (narrow ? 0.32 : 0.36)
  const face = (u: number, v: number, depth: number): Vec => [
    side * width * u,
    v * h,
    side * (d / 2 - depth),
  ]
  k.quad(
    s.coal,
    face(-1, 0.18, 0.085),
    face(1, 0.18, 0.085),
    face(1, 0.96, 0.085),
    face(-1, 0.96, 0.085),
  )
  const rows = Math.max(2, Math.round(h * 0.29))
  const step = 0.255 / rows
  for (const base of [0.2, 0.56]) {
    for (let i = 0; i < rows; i++) {
      const y = base + i * step
      const span = 0.76 - (0.33 * i) / rows
      const upper = y + step * 0.64
      k.quad(
        s.steel,
        face(-1, y, 0.021),
        face(1, y, 0.021),
        face(1, upper, 0.088),
        face(-1, upper, 0.088),
        '#ad9380',
        width / 2,
        (step * h) / 3,
        0.54,
      )
      const seam = y + step * 0.75
      const end = seam + step * 0.15
      k.quad(
        s.lamp,
        face(-span, seam, 0.075),
        face(span, seam, 0.075),
        face(span, end, 0.075),
        face(-span, end, 0.075),
        accent,
      )
    }
  }
  const throat = narrow ? 0.31 : 0.55
  for (const hand of [-1, 1]) {
    const cheek = (u: number, v: number, depth: number) => face(hand * u, v, depth)
    const a = cheek(throat, 0.81, 0.011),
      b = cheek(1.05, 0.72, 0.018)
    const c = cheek(1.05, 0.96, 0.003),
      e = cheek(0.9, 0.96, 0.003)
    if (hand === 1) k.quad(s.steel, a, b, c, e, rim, 0.5, 0.66, 0.46)
    else k.quad(s.steel, b, a, e, c, rim, 0.5, 0.66, 0.46)
    k.box(
      s.chain,
      hand * width * throat * 0.53,
      h * 0.88,
      side * (d / 2 - 0.05),
      0.12,
      h * 0.13,
      0.08,
      '#aa9582',
    )
  }
  k.quad(
    s.steel,
    face(-0.74, 0.46, 0.078),
    face(0.74, 0.46, 0.078),
    face(1.09, 0.52, 0.002),
    face(-1.09, 0.52, 0.002),
    rim,
    width / 2,
    0.25,
    0.45,
  )
  k.quad(
    s.chain,
    face(-1.09, 0.52, 0.002),
    face(1.09, 0.52, 0.002),
    face(1, 0.56, 0.084),
    face(-1, 0.56, 0.084),
    '#b79979',
    width / 2,
    0.15,
  )
}

function shutters({ k, s, w, h, d, accent }: Machine, side: number) {
  const rows = Math.max(3, Math.round(h * 0.69))
  const step = (h * 0.61) / rows
  const z = side * d * 0.5
  const width = w * 0.35
  k.box(s.coal, 0, h * 0.52, z - side * 0.09, width * 2, h * 0.65, 0.036)
  for (let i = 0; i < rows; i++) {
    const y = h * 0.215 + i * step
    for (const hand of [-1, 1]) {
      const point = (u: number, v: number, depth: number): Vec => [
        side * hand * width * u,
        y + step * (v + u * 0.28),
        z - side * depth,
      ]
      const a = point(0, 0, 0.015),
        b = point(1, 0, 0.015)
      const c = point(1, 0.65, 0.075),
        e = point(0, 0.65, 0.075)
      if (hand === 1) k.quad(s.steel, a, b, c, e, rim, width / 3, step / 4, 0.65)
      else k.quad(s.steel, b, a, e, c, rim, width / 3, step / 4, 0.65)
    }
    if (i === 1) {
      const lamp = (u: number, v: number): Vec => [side * width * u, y + step * v, z - side * 0.058]
      k.quad(
        s.lamp,
        lamp(-0.49, 0.81),
        lamp(0.49, 0.81),
        lamp(0.49, 0.97),
        lamp(-0.49, 0.97),
        accent,
      )
    }
  }
  k.box(s.bronze, 0, h * 0.52, z - side * 0.05, 0.12, h * 0.67, 0.1, brass)
}

function enamel(zone: number, hot: boolean, narrow: boolean, stage?: Champion) {
  if (stage) return '#554752'
  if (hot) return narrow ? '#914c38' : '#ae6041'
  return zone === 3 ? '#72c5a6' : zone === 2 ? '#9ccfe4' : '#ddaa68'
}

export function engine(machine: Machine, hot: boolean, stage?: Champion) {
  const { k, s, w, h, d, zone } = machine
  const narrow = h > w * 1.8
  const paint = enamel(zone, hot, narrow, stage)
  // Studs penetrate 10 cm. Keep a continuous shell behind both banks.
  const inset = 0.094
  k.box(s.cargo, 0, h * 0.5, 0, w - inset * 2, h - 0.32, d - inset * 2, paint)
  const plinth = Math.min(h * 0.14, 0.86)
  const crown = Math.min(h * 0.1, 0.51)
  k.box(s.chain, 0, plinth / 2, 0, w, plinth, d)
  k.box(s.steel, 0, plinth, 0, w - 0.02, 0.14, d - 0.02, rim)
  k.box(s.steel, 0, h - crown / 2 - 0.12, 0, w, crown, d, rim)
  k.box(s.chain, 0, h - 0.085, 0, w * 0.86, 0.17, d * 0.86)
  for (const side of [-1, 1]) {
    impeller(machine, side, stage === 'split' && side === 1)
    if (stage === 'hammer' && side === 1) {
      k.box(s.steel, 0, h * 0.5, d * 0.5 - 0.05, w - 0.54, h - 0.47, 0.09, '#201e29')
    } else if (hot) firebox(machine, side, narrow)
    else shutters(machine, side)
    for (const hand of [-1, 1]) {
      const x = side * (w / 2 - 0.2)
      const z = hand * (d / 2 - 0.2)
      k.pipe(s.bronze, [x, plinth, z], [x, h - crown, z], 0.198, 0.198, brass, 8, false)
      for (const y of [plinth + 0.18, h - crown - 0.29])
        k.box(s.steel, x, y, z, 0.4, 0.3, 0.4, paint)
    }
  }
}
