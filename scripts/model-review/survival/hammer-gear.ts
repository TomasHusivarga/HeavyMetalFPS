import { Matrix, type StandardMaterial, TransformNode, Vector3 } from '@babylonjs/core'
import type { Foe } from '../house/rules'
import type { Ironworks, Vec } from './castings'
import { altitude } from './land.ts'

const steel = '#57535a',
  scale = '#241c20',
  rim = '#b7aca0',
  rust = '#82341c',
  bronze = '#bd7733',
  fire = '#ff9926'
const sides = [-1, 1]
const span = 1.26,
  back = -0.48

function yoke({ pipe, cable }: Ironworks, metal: StandardMaterial, hot: StandardMaterial) {
  pipe(metal, [0, 0.1, 0], [0, 0.18, back], 0.18, 0.23, scale)
  pipe(metal, [0, 0.18, back], [0, 0.98, back], 0.22, 0.16, rust, 10)
  for (const y of [0.2, 0.5, 0.8]) {
    pipe(metal, [0, y, back], [0, y + 0.09, back], 0.241, 0.22, steel)
    pipe(hot, [0, y + 0.09, back], [0, y + 0.13, back], 0.215, 0.212, fire)
  }
  for (const s of sides) {
    const x = span * s
    const pivot: Vec = [x, 0.94, back]
    pipe(metal, [0, 0.23, back], pivot, 0.145, 0.105, steel)
    pipe(metal, [0, 0.83, back], pivot, 0.09, 0.11, bronze)
    cable(metal, [0, 0.32, back - 0.1], [x, 0.85, back - 0.18], 0.36, 0.053, scale)
    cable(metal, [0, 0.62, back - 0.11], [x, 1.1, back - 0.18], 0.39, 0.026, rust)
    pipe(metal, [x, 0.74, back], [x, 1.24, back], 0.239, 0.29, scale, 12)
    for (const y of [0.76, 1.13]) {
      pipe(metal, [x, y, back], [x, y + 0.11, back], 0.32, 0.299, rust, 12)
      pipe(metal, [x, y, back], [x, y + 0.026, back], 0.329, 0.324, rim, 12, false)
    }
    pipe(hot, [x, 0.87, back], [x, 1.13, back], 0.266, 0.282, '#ff6313', 12, false)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      const rail = (r: number, y: number): Vec => [x + r * Math.cos(a), y, back + r * Math.sin(a)]
      pipe(metal, rail(0.274, 0.82), rail(0.284, 1.17), 0.057, 0.05, steel, 6, false)
      pipe(metal, rail(0.27, 1.21), rail(0.307, 1.276), 0.043, 0.039, bronze, 6)
    }
    pipe(metal, [x + s * 0.22, 1.03, back], [x + s * 0.44, 1.28, back], 0.145, 0.105, rust)
    pipe(metal, [x + s * 0.44, 1.26, back], [x + s * 0.51, 1.61, back], 0.11, 0.004, rim)
  }
}

function ram({ pipe, quad }: Ironworks, metal: StandardMaterial, hot: StandardMaterial) {
  function collar(lo: number, hi: number, r: number, end: number, color: string, lit = false) {
    pipe(lit ? hot : metal, [0, lo, 0], [0, hi, 0], r, end, color, 12, false)
  }
  pipe(metal, [0, 0, 0], [0, 0.17, 0], 0.25, 0.405, steel, 12)
  collar(0.17, 0.25, 0.405, 0.421, rim)
  collar(0.25, 0.32, 0.421, 0.412, fire, true)
  collar(0.32, 0.46, 0.412, 0.378, rust)
  collar(0.46, 0.56, 0.378, 0.223, bronze)
  collar(0.56, 0.62, 0.223, 0.142, scale)
  collar(0.62, 2.84, 0.142, 0.142, rim)
  collar(2.84, 2.93, 0.142, 0.209, bronze)
  collar(2.93, 3.11, 0.209, 0.17, fire, true)
  collar(3.11, 3.18, 0.17, 0.224, steel)
  pipe(metal, [0, 3.18, 0], [0, 3.44, 0], 0.224, 0.034, rust, 12)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const point = (r: number, y: number, offset = 0): Vec => [
      r * Math.cos(a + offset),
      y,
      r * Math.sin(a + offset),
    ]
    const top = point(0.459, 0.426),
      l = point(0.421, 0.41, -0.18),
      r = point(0.421, 0.41, 0.18),
      tooth = point(0.446, 0.024),
      heel = point(0.234, 0.024),
      seat = point(0.32, 0.44)
    quad(metal, top, r, tooth, l, i % 2 ? steel : bronze, 0.05, 0.11)
    quad(metal, tooth, r, seat, heel, scale, 0.05, 0.11)
    quad(metal, heel, seat, l, tooth, steel, 0.05, 0.11)
    quad(metal, seat, r, top, l, rim, 0.04, 0.05)
    pipe(metal, point(0.344, 0.38), point(0.467, 0.384), 0.032, 0.035, rim, 6)
    if (i % 2) continue
    pipe(metal, point(0.198, 2.9), point(0.18, 3.16), 0.034, 0.035, scale, 6, false)
    pipe(metal, point(0.13, 0.59), point(0.13, 2.88), 0.028, 0.028, steel, 5, false)
  }
}

function ease(n: number) {
  const t = Math.max(0, Math.min(1, n))
  return t * t * (3 - 2 * t)
}

export function hammerGear(
  shop: Ironworks,
  metal: StandardMaterial,
  hot: StandardMaterial,
  batch: (label: string, capacity: number) => (pose: Matrix) => void,
) {
  yoke(shop, metal, hot)
  const frame = batch('Drop Hammer / furnace yoke', 1)
  ram(shop, metal, hot)
  const drive = batch('Drop Hammer / pile driver', 2)
  return (root: TransformNode) => {
    const pelvis = root.getDescendants().find((node) => node.name === 'Pelvis')
    if (!(pelvis instanceof TransformNode)) throw new Error('Missing Snare pelvis')
    const local = Matrix.Identity(),
      world = Matrix.Identity(),
      axis = new Vector3()
    return (f: Foe) => {
      const base = pelvis.computeWorldMatrix(true)
      frame(base)
      const smash = f.attack === 'smash' && f.hp > 0
      const progress = smash && f.charge && f.wind ? 1 - f.charge / f.wind : 0
      const lift = ease(progress / 0.62)
      const strike = progress
        ? Math.max(0, (progress - 0.8) / 0.2) ** 2
        : smash
          ? ease((f.recovery - 0.79) / 0.59)
          : 0
      const raised = -0.69 + 0.77 * lift
      for (const s of sides) {
        const x = span * s
        let height = raised
        if (strike > 0) {
          Vector3.TransformCoordinatesFromFloatsToRef(x, 0, back, base, axis)
          const ground = (altitude(axis.x, axis.z) - axis.y) / base.m[5]
          height += strike * (ground - raised)
        }
        Matrix.RotationYToRef(s * (0.69 + height) * 0.83, local)
        local.setTranslationFromFloats(x, height, back)
        local.multiplyToRef(base, world)
        drive(world)
      }
    }
  }
}
