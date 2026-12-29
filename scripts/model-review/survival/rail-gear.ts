import { Matrix, Quaternion, type StandardMaterial, TransformNode, Vector3 } from '@babylonjs/core'
import type { Foe } from '../house/rules'
import type { Ironworks, Vec } from './castings'
import { railMuzzle, railOffset, railRecovery } from './champion-lanes.ts'
import { levelY } from './roster.ts'

const iron = '#353237',
  copper = '#873f2a',
  patina = '#336862',
  brass = '#c68843',
  nickel = '#999799',
  soot = '#191922',
  cyan = '#35deff',
  white = '#d7ffff'
const sides = [-1, 1]

function ease(t: number) {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

export function railGear(
  { pipe, cable }: Ironworks,
  metal: StandardMaterial,
  hot: StandardMaterial,
  batch: (label: string, capacity: number) => (pose: Matrix) => void,
) {
  for (const s of sides) {
    pipe(metal, [s * 0.26, -0.2, -0.22], [s * 0.86, -0.39, 0.02], 0.17, 0.12, copper)
    pipe(metal, [s * 0.86, -0.39, 0], [s * 0.86, -0.36, 0.98], 0.11, 0.153, iron)
    cable(metal, [s * 0.37, -0.38, 0], [s * 0.9, -0.36, 0.87], 0.59, 0.047, soot)
    for (const y of [-0.46, -0.28]) {
      pipe(metal, [s * 0.4, y, 0.98], [s * 1.19, y, 0.98], 0.103, 0.095, iron)
      pipe(metal, [s * 1.07, y, 0.98], [s * 1.2, y, 0.98], 0.116, 0.102, brass)
    }
  }
  const carriage = batch('Split Rail / slides', 1)

  function braid(s: number, i: number) {
    for (const strand of sides) {
      let last: Vec = [s * 0.15, i * 0.17, 0.61]
      for (let j = 1; j <= 16; j++) {
        const t = j / 16,
          a = t * Math.PI * 4,
          bow = 4 * t * (1 - t)
        const next: Vec = [
          s * (0.18 + bow * (0.27 + strand * 0.032 * Math.cos(a))),
          i * (0.2 + t * 0.22 + bow * (0.17 + strand * 0.032 * Math.sin(a))),
          0.62 + 0.74 * t,
        ]
        pipe(metal, last, next, 0.033, 0.033, strand > 0 ? copper : soot, 5, false)
        last = next
      }
    }
  }

  function winding(s: number) {
    for (const y of [-0.46, -0.28]) {
      pipe(metal, [-s * 0.73, y, 0.98], [0, y, 0.98], 0.063, 0.063, nickel)
    }
    pipe(metal, [0, -0.53, 0.98], [0, 0, 0.98], 0.117, 0.157, copper)
    pipe(metal, [0, -0.39, 0.85], [0, -0.39, 1.14], 0.131, 0.094, iron, 8)
    pipe(metal, [0, -0.39, 1.13], [0, -0.39, 1.18], 0.074, 0.058, brass, 6)
    const band = (a: number, b: number, r: number, end: number, color: string) =>
      pipe(metal, [0, 0, a], [0, 0, b], r, end, color, 14, false)
    pipe(metal, [0, 0, 0.53], [0, 0, 1.32], 0.19, 0.18, soot, 14)
    band(0.53, 0.62, 0.19, 0.32, patina)
    band(0.62, 0.68, 0.32, 0.3, brass)
    band(0.68, 0.69, 0.3, 0.19, iron)
    for (let j = 0; j < 5; j++) {
      const z = 0.69 + j * 0.09
      band(z, z + 0.045, 0.19, 0.267, iron)
      band(z + 0.045, z + 0.063, 0.267, 0.267, j === 1 ? patina : brass)
      band(z + 0.063, z + 0.09, 0.267, 0.19, copper)
    }
    let wire: Vec = [0.28, 0, 0.65]
    for (let j = 1; j <= 80; j++) {
      const a = (s * Math.PI * j) / 8
      const next: Vec = [0.28 * Math.cos(a), 0.28 * Math.sin(a), 0.65 + (0.55 * j) / 80]
      pipe(metal, wire, next, 0.028, 0.028, j > 62 && j < 70 ? patina : '#bd6340', 5, false)
      wire = next
    }
    band(1.14, 1.22, 0.19, 0.35, iron)
    band(1.22, 1.27, 0.35, 0.34, nickel)
    band(1.27, 1.32, 0.34, 0.24, copper)
    band(1.32, 1.34, 0.24, 0.19, brass)
    pipe(hot, [0, 0, 1.31], [0, 0, 1.36], 0.2, 0.17, cyan, 14)
    pipe(metal, [0, 0, 1.35], [0, 0, 1.4], 0.135, 0.115, soot, 10)
    pipe(hot, [0, 0, 1.39], [0, 0, railMuzzle], 0.092, 0.057, white, 10)

    for (const i of sides) {
      const socket: Vec = [s * 0.18, i * 0.22, 1.24]
      const knuckle: Vec = [s * 0.25, i * 0.42, 1.36]
      const tooth: Vec = [s * 0.14, i * 0.32, i > 0 ? 1.63 : 1.57]
      pipe(metal, socket, knuckle, 0.118, 0.093, patina, 6)
      pipe(metal, knuckle, tooth, 0.099, 0.047, brass, 6)
      pipe(metal, tooth, [s * 0.075, i * 0.199, 1.67], 0.049, 0.018, nickel, 6)
      pipe(hot, [s * 0.094, i * 0.228, 1.646], [s * 0.067, i * 0.18, 1.68], 0.033, 0.014, cyan)
      braid(s, i)
    }
    return batch(`Split Rail / winding ${s}`, 1)
  }
  const jaws = sides.map(winding)

  for (let j = 0; j < 5; j++) {
    const a = (2 * Math.PI * j) / 5
    const arc = (r: number, offset: number, z: number): Vec => [
      Math.cos(a + offset) * r,
      Math.sin(a + offset) * r,
      z,
    ]
    const kink = arc(0.26, 0.26, 0.168)
    const bend = arc(0.35, -0.11, 0.093)
    pipe(hot, [0, 0, 0], kink, 0.043, 0.016, white, 5, false)
    pipe(hot, kink, bend, 0.018, 0.027, cyan, 5, false)
    pipe(hot, bend, arc(j % 2 ? 0.44 : 0.6, 0.22, 0.27), 0.029, 0.001, cyan, 5, false)
  }
  pipe(hot, [0, 0, -0.045], [0, 0, 0.27], 0.17, 0.021, white, 9)
  const sparks = batch('Split Rail / corona', 2)

  return (root: TransformNode) => {
    const socket = root.getDescendants().find((n) => n.name === '04 | Warden of the Groove')
    if (!(socket instanceof TransformNode)) throw new Error('Missing Split Rail socket')
    const frame = Matrix.Identity(),
      local = Matrix.Identity(),
      world = Matrix.Identity()
    const scale = new Vector3(),
      center = new Vector3(),
      aim = new Vector3()
    const rotation = new Quaternion(),
      target = new Quaternion()
    return (f: Foe) => {
      const live = f.hp > 0 && !f.fall && f.attack === 'split'
      const charging = live && f.charge > 0 && f.wind > 0
      const elapsed = live && f.recovery > 0 ? railRecovery - f.recovery : railRecovery
      const open = charging
        ? ease((1 - f.charge / f.wind) / 0.68)
        : 1 - ease((elapsed - 0.16) / 0.54)
      const kick = ease(elapsed / 0.075) * (1 - ease((elapsed - 0.075) / 0.28))
      const energy = charging ? ease(1 - f.charge / f.wind) : 1 - ease(elapsed / 0.14)

      // The airborne rig rolls between shots. Level the carriage against the committed lanes.
      const mount = socket.computeWorldMatrix(true)
      Vector3.TransformCoordinatesFromFloatsToRef(0, 0.2, 0, mount, center)
      aim.set(f.x, levelY(f), f.z)
      Vector3.LerpToRef(center, aim, open, center)
      Quaternion.RotationYawPitchRollToRef(f.angle, 0, 0, target)
      Quaternion.SlerpToRef(root.rotationQuaternion ?? target, target, open, rotation)
      scale.setAll(1 - 0.63 * Math.max(0, (f.fall - 0.78) / 0.22))
      Matrix.ComposeToRef(scale, rotation, center, frame)
      Matrix.TranslationToRef(0, 0, -0.23 * kick, local)
      local.multiplyToRef(frame, world)
      carriage(world)
      const gap = 1.28 + (railOffset - 1.28) * open
      for (let j = 0; j < 2; j++) {
        const x = sides[j] * gap
        Matrix.TranslationToRef(x, 0, -0.23 * kick, local)
        local.multiplyToRef(frame, world)
        jaws[j](world)
        if (energy < 0.02) continue
        const size = energy * (1 + 0.46 * kick + 0.09 * Math.sin(f.age * 47))
        Quaternion.RotationYawPitchRollToRef(0, 0, sides[j] * f.age * 9, target)
        scale.setAll(size)
        aim.set(x, 0, railMuzzle - 0.23 * kick)
        Matrix.ComposeToRef(scale, target, aim, local)
        local.multiplyToRef(frame, world)
        sparks(world)
      }
    }
  }
}
