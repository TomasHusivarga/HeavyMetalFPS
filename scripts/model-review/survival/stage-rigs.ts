import type { SpotLight } from '@babylonjs/core'
import type { SideStage } from './b-sides.ts'
import type { Vec } from './castings.ts'
import { terrain } from './land.ts'
import type { Piece } from './props.ts'

type Site = Pick<SideStage, 'id' | 'deck' | 'tower' | 'accent'>
const metal = '#b7a99a'
const brass = '#eac27d'
const wings = [-1, 1]

function lamp(stage: Site, side: number) {
  const x = side * 4.1
  const y = 6.78
  const z = Math.hypot(stage.deck.x - stage.tower.x, stage.deck.z - stage.tower.z)
  const dx = -x * 0.88
  const dz = 5.3
  const span = Math.hypot(dx, y, dz)
  const point = (t: number): Vec => [x + (t * dx) / span, y - (t * y) / span, z + (t * dz) / span]
  return { x, y, z, dx, dz, point }
}

export function aimRig(light: SpotLight, stage: Site, side: number) {
  const { dx, dz, y, point } = lamp(stage, side)
  const [x, h, z] = point(0.83)
  const { tower } = stage
  const onX = stage.id === 'split'
  light.position.set(tower.x + (onX ? z : x), terrain(tower) + h, tower.z + (onX ? -x : z))
  light.direction.set(onX ? dz : dx, -y, onX ? -dx : dz).normalize()
  if (onX) light.diffuse.set(0.2, 0.83, 1)
  else light.diffuse.set(1, 0.62, 0.22)
  light.specular.copyFrom(light.diffuse).scaleInPlace(0.45)
  light.range = 20
  light.angle = 1.03
  light.exponent = 8
}

function span({ k, s, d }: Piece, stage: Site, side: number) {
  const { box, pipe, cable } = k
  const { x, y, z, point } = lamp(stage, side)
  const rail = x + side * 0.25
  const start = d * 0.5 - 0.71
  const low = y + 1.05
  const top = low + 0.73
  const root: Vec = [0, low, start]
  const end: Vec = [rail, low, z]
  const cross = (t: number, h: number): Vec => [rail * t, h, start + (z - start) * t]
  for (const height of [low, top])
    pipe(s.steel, cross(0, height), cross(1, height), 0.13, 0.13, metal, 6)
  for (let i = 0; i < 6; i++) {
    pipe(
      s.bronze,
      cross(i / 6, i % 2 ? low : top),
      cross((i + 1) / 6, i % 2 ? top : low),
      0.086,
      0.086,
      brass,
      5,
      false,
    )
  }
  pipe(s.chain, [rail, top + 0.11, z], [rail, low - 0.14, z], 0.18, 0.18)
  pipe(s.steel, root, [0, top, start], 0.14, 0.14, metal)
  cable(s.coal, [side * 1.35, top + 0.2, start], end, 1.31, 0.054)
  cable(s.coal, [rail, low, z], [x, y, z], 0.33, 0.047, metal, 5)
  box(s.bronze, x, low, z, 0.59, 0.28, 0.66, brass)
  for (const a of wings) {
    box(s.steel, x + a * 0.52, y + 0.45, z, 0.12, 1.07, 0.2, metal)
    pipe(s.bronze, [x + a * 0.46, y, z], [x + a * 0.66, y, z], 0.169, 0.14, brass, 6)
  }
  box(s.steel, x, y + 0.94, z, 1.16, 0.22, 0.21)
  pipe(s.chain, point(-0.6), point(0.44), 0.35, 0.55, metal, 12)
  pipe(s.steel, point(-0.42), point(-0.27), 0.47, 0.5, metal, 12)
  pipe(s.bronze, point(0.4), point(0.51), 0.61, 0.62, brass, 12)
  pipe(s.coal, point(0.51), point(0.62), 0.61, 0.5, metal, 12)
  pipe(s.lamp, point(0.61), point(0.68), 0.42, 0.4, stage.accent, 12)
  pipe(s.lamp, point(0.68), point(0.7), 0.28, 0.24, '#fffada', 12)
}

function stamps({ k, s, h, d }: Piece, stage: Site) {
  const { box, pipe } = k
  const z = d / 2 + 0.24
  const level = h - 0.74
  for (const a of wings) {
    const x = a * 1.68
    pipe(s.steel, [x, h - 0.3, 0], [x, h + 2.35, 0], 0.72, 0.47, metal, 10)
    pipe(s.lamp, [x, h + 1.7, 0], [x, h + 2.06, 0], 0.59, 0.57, stage.accent, 10)
    pipe(s.chain, [x, h + 2.06, 0], [x, h + 2.41, 0], 0.65, 0.67, metal, 10)
    pipe(s.steel, [x, h + 2.4, 0], [x * 1.54, h + 4.98, 0], 0.52, 0, brass, 10)
    pipe(s.bronze, [x, h + 0.81, 0], [a * 3.94, 8.52, 4.76], 0.104, 0.104, brass, 6)
    box(s.chain, a * 1.82, level - 0.16, z, 0.65, 1.47, 1.14)
    box(s.steel, a * 1.82, level - 0.16, z, 0.41, 1.6, 1.22, brass)
    box(s.lamp, a * 1.78, level - 0.16, z + 0.63, 0.18, 1.31, 0.047, stage.accent)
  }
  pipe(s.chain, [0, h - 2.14, z], [0, h + 1.98, z], 0.32, 0.42, metal, 8)
  for (let j = 0; j < 6; j++) {
    const y = h - 0.1 + j * 0.31
    pipe(s.bronze, [0, y, z], [0, y + 0.147, z], 0.49, 0.49, brass)
  }
  box(s.steel, 0, level - 0.16, z, 3.54, 1.27, 1.0, metal)
  box(s.bronze, 0, level - 0.16, z + 0.49, 2.77, 0.68, 0.12, brass)
  box(s.lamp, 0, level - 0.16, z + 0.56, 2.46, 0.34, 0.06, stage.accent)
  box(s.chain, 0, level - 0.19, z + 0.62, 1.0, 1.25, 0.25)
  box(s.lamp, 0, level - 0.21, z + 0.76, 0.48, 0.75, 0.03, stage.accent)
}

function coils({ k, s, h }: Piece, stage: Site) {
  const { pipe, ring, cable } = k
  for (const a of wings) {
    const x = 1.27 * a
    const axle = (y: number): Vec => [x, h + y, 0]
    pipe(s.chain, axle(-0.23), axle(4.12), 0.51, 0.41, metal, 12)
    for (let i = 0; i < 6; i++) {
      const y = 0.32 + 0.49 * i
      pipe(s.bronze, axle(y), axle(y + 0.18), 0.76, 0.66, brass, 12)
      pipe(s.lamp, axle(y + 0.18), axle(y + 0.32), 0.58, 0.46, stage.accent, 12)
    }
    pipe(s.steel, axle(3.21), axle(4.04), 0.82, 0.48, metal, 10)
    pipe(s.bronze, axle(4.04), axle(5.42), 0.34, 0.014, brass)
    cable(s.chain, axle(3.4), [4.18 * a, 8.47, 4.7], 0.5, 0.11)
    cable(s.steel, axle(2.98), [0, 8.46, 2.83], 0.42, 0.12, metal)
  }
  const z = 2.66
  pipe(s.coal, [0, 9.43, z - 0.4], [0, 9.43, z], 1.34, 1.29, metal, 24)
  ring(s.bronze, 0, 9.43, z, 1.26, 0.105, brass, 24)
  const p = (x: number, y: number): Vec => [x, 9.43 + y, z + 0.05]
  k.quad(s.lamp, p(-0.31, -0.15), p(0.18, 0.12), p(0.6, 1), p(-0.05, 1), stage.accent)
  k.quad(s.lamp, p(-0.53, -0.08), p(0.54, 0.18), p(0.13, 0.21), p(-0.32, 0.15), stage.accent)
  k.quad(s.lamp, p(-0.55, -1), p(-0.42, -1), p(0.54, 0.18), p(0.03, 0.07), stage.accent)
}

export function marquee(piece: Piece, stage: Site) {
  const { k } = piece
  const { tower } = stage
  k.at(tower.x, terrain(tower), tower.z, stage.id === 'split' ? Math.PI / 2 : 0)
  for (const side of wings) span(piece, stage, side)
  if (stage.id === 'hammer') stamps(piece, stage)
  else coils(piece, stage)
}
