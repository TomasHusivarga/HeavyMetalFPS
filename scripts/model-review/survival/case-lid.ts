import { Matrix, type Scene, type StandardMaterial } from '@babylonjs/core'
import type { Point } from '../house/map'
import type { Ironworks } from './castings'
import { altitude, terrain } from './land'

export const caseOpeningSeconds = 1.6
const capacity = 16
const brass = '#ffb453',
  steel = '#b4afab',
  rubber = '#221d23',
  enamel = '#9c4527'
const sides = [-1, 1]
const hingeY = 0.91,
  hingeZ = -0.71,
  pinY = 0.71,
  pinZ = 0.77
type Hardware = { body: StandardMaterial; lamp: StandardMaterial; shop: Ironworks }

function ease(age: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (age - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

function tray({ shop, body }: Hardware) {
  const { box, pipe } = shop
  box(body, 0, 0.13, 0, 2.18, 0.28, 1.29, rubber)
  box(body, 0, 0.28, 0, 2.2, 0.054, 1.32, steel)
  box(body, 0, 0.47, 0, 2.1, 0.34, 1.24, enamel, 1.8)
  box(body, 0, 0.65, 0, 1.94, 0.04, 1.14, rubber)
  for (const side of sides) {
    const x = side * 0.73
    box(body, 0, 0.75, side * 0.57, 2.1, 0.26, 0.1, enamel, 1.8)
    box(body, side * 1, 0.75, 0, 0.1, 0.26, 1.06, enamel, 1.8)
    box(body, 0, 0.867, side * 0.58, 2.16, 0.08, 0.13, rubber)
    box(body, side * 1, 0.867, 0, 0.16, 0.08, 1.04, rubber)
    box(body, 0, 0.9, side * 0.55, 1.89, 0.02, 0.086, brass)
    box(body, side * 0.96, 0.9, 0, 0.06, 0.02, 1.18, brass)
    box(body, x, 0.5, 0, 0.17, 0.81, 1.36, steel)
    for (const face of sides) {
      const z = face * 0.61
      box(body, side * 1.08, 0.58, face * 0.24, 0.095, 0.28, 0.12, steel)
      box(body, side * 1.03, 0.49, z, 0.17, 0.83, 0.16, '#ce853f')
      pipe(body, [side * 1.02, 0.1, z], [side * 1.02, 0.28, z], 0.145, 0.145, steel)
      pipe(body, [x, 0.37, 0.68 * face], [x, 0.37, 0.715 * face], 0.051, 0.051, rubber, 6)
    }
    pipe(body, [side * 1.14, 0.59, -0.29], [side * 1.14, 0.59, 0.29], 0.067, 0.067, rubber)
    pipe(body, [0, 0.59, side * 0.61], [0, 0.59, side * 0.7], 0.31, 0.29, brass)
    pipe(body, [0, 0.59, side * 0.7], [0, 0.59, side * 0.73], 0.25, 0.25, rubber)
    box(body, x, 0.77, 0.71, 0.26, 0.26, 0.09, rubber)
    pipe(body, [x - 0.12, pinY, pinZ], [x + 0.12, pinY, pinZ], 0.04, 0.04, steel)
    box(body, x, 0.8, hingeZ, 0.22, 0.2, 0.1, steel)
    pipe(body, [x - 0.16, hingeY, hingeZ], [x + 0.16, hingeY, hingeZ], 0.071, 0.071, brass)
  }
}

function cover({ shop, body }: Hardware) {
  const { box, pipe } = shop
  shop.at(0, -hingeY, -hingeZ)
  box(body, 0, 1.07, 0, 2.1, 0.29, 1.24, enamel, 1.8)
  box(body, 0, 1.24, 0, 2.23, 0.12, 1.32, brass)
  box(body, 0, 0.96, 0, 2.16, 0.086, 1.29, rubber)
  box(body, 0, 1.31, 0, 1.94, 0.032, 1.06, '#393539')
  box(body, 0, 0.915, 0, 1.91, 0.02, 1.07, '#463338')
  for (const side of sides) {
    const x = side * 0.73
    box(body, x, 1.13, 0, 0.17, 0.43, 1.36, steel)
    box(body, x, 1.34, 0, 0.19, 0.04, 1.4, rubber)
    box(body, x, 0.97, 0.71, 0.26, 0.11, 0.09, rubber)
    box(body, x, 0.97, 0.77, 0.2, 0.058, 0.04, brass)
    box(body, x, 0.98, hingeZ, 0.15, 0.14, 0.1, steel)
    for (const z of [-0.61, 0.61]) {
      box(body, side * 1.03, 1.1, z, 0.17, 0.37, 0.16, '#ce853f')
      pipe(body, [side * 1.02, 1.1, z], [side * 1.02, 1.28, z], 0.145, 0.145, steel)
    }
    box(body, side * 0.26, 1.41, 0, 0.085, 0.24, 0.14, steel)
  }
  box(body, 0, 1.53, 0, 0.68, 0.14, 0.18, rubber)
  for (const x of [-0.86, 0.86]) {
    box(body, x, 0.886, 0, 0.05, 0.087, 1.17, brass)
    for (const z of [-0.49, 0.49]) pipe(body, [x, 0.876, z], [x, 0.804, z], 0.054, 0.039, steel, 6)
  }
  for (const z of [-0.48, 0.48]) box(body, 0, 0.886, z, 1.7, 0.072, 0.064, steel)
  for (let i = -4; i <= 4; i++) box(body, i * 0.15, 0.881, 0, 0.063, 0.064, 0.83, rubber)
  pipe(body, [0, 0.871, 0], [0, 0.821, 0], 0.35, 0.305, brass, 8)
  pipe(body, [0, 0.82, 0], [0, 0.814, 0], 0.25, 0.25, rubber, 8)
  pipe(body, [0, 0.817, 0], [0, 0.812, 0], 0.15, 0.13, steel, 6)
  shop.at(0, 0, 0)
}

export function caseLids(scene: Scene, hardware: Hardware) {
  const { shop, body, lamp } = hardware
  const parts: ReturnType<typeof shop.finish> = []
  let count = 0
  function part(name: string) {
    const [mesh] = shop.finish(name)
    const matrices = new Float32Array(16 * capacity)
    mesh.alwaysSelectAsActiveMesh = true
    mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
    mesh.setEnabled(false)
    parts.push(mesh)
    return (matrix: Matrix) => matrix.copyToArray(matrices, count * 16)
  }
  tray(hardware)
  const base = part('Spent case')
  cover(hardware)
  const lid = part('Case lid')
  for (const x of [-0.73, 0.73]) {
    shop.box(body, x, 0.13, 0, 0.18, 0.26, 0.052, brass)
    shop.box(body, x, 0.13, 0.028, 0.11, 0.15, 0.02, '#794027')
  }
  const clasps = part('Case clasps')
  shop.box(lamp, 0, 0.688, 0, 1.86, 0.039, 1, '#421302')
  for (const z of [-0.24, 0.24]) {
    for (const x of [-0.48, 0, 0.48]) {
      const coin = (y: number, r: number, top: number, h: number, color: string) =>
        shop.pipe(lamp, [x, y, z], [x, y + h, z], r, top, color, 10)
      coin(0.706, 0.214, 0.208, 0.026, '#77270e')
      coin(0.732, 0.208, 0.202, 0.016, '#b34c0c')
      coin(0.748, 0.202, 0.193, 0.024, z * x > 0 ? '#eb9225' : '#ffb436')
      coin(0.771, 0.178, 0.162, 0.014, '#79330e')
      coin(0.785, 0.136, 0.128, 0.014, '#ffd659')
      shop.pipe(lamp, [x, 0.798, z], [x, 0.809, z], 0.056, 0.056, '#8e3d12', 6)
    }
  }
  const glow = part('Case lining')
  const root = Matrix.Identity(),
    local = Matrix.Identity(),
    world = Matrix.Identity()
  function render(p: Point & { zone: number }, age: number) {
    if (age < 0 || age >= caseOpeningSeconds || count === capacity) return
    const yaw = p.zone ? -(p.zone - 1) * Math.PI * 0.5 : 0
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const dx = altitude(p.x + 0.5, p.z) - altitude(p.x - 0.5, p.z)
    const dz = altitude(p.x, p.z + 0.5) - altitude(p.x, p.z - 0.5)
    const pitch =
      1.72 * ease(age, 0.08, 0.39) - 0.19 * ease(age, 0.39, 0.52) + 0.05 * ease(age, 0.52, 0.65)
    const y = terrain(p)
    let sink = 2.75 * ease(age, 0.96, caseOpeningSeconds)
    const eye = scene.activeCamera?.position
    if (eye) {
      const near = 1 - ease(Math.hypot(eye.x - p.x, eye.z - p.z), 1.78, 2.35)
      const top = hingeY + 1.51 * Math.sin(pitch) + 0.69 * Math.max(0, Math.cos(pitch))
      const headroom = eye.y - y - (eye.x - p.x) * dx - (eye.z - p.z) * dz
      sink = Math.max(sink, near * (top + 0.24 - headroom))
    }
    // Apply the same slope shear to all four pieces after their local rotations.
    Matrix.FromValuesToRef(
      c,
      c * dx - s * dz,
      -s,
      0,
      0,
      1,
      0,
      0,
      s,
      s * dx + c * dz,
      c,
      0,
      p.x,
      y - sink,
      p.z,
      1,
      root,
    )
    base(root)
    Matrix.RotationXToRef(-pitch, local)
    local.setTranslationFromFloats(0, hingeY, hingeZ)
    local.multiplyToRef(root, world)
    lid(world)
    Matrix.RotationXToRef(2.92 * ease(age, 0, 0.16) - 0.25 * ease(age, 0.16, 0.27), local)
    local.setTranslationFromFloats(0, pinY, pinZ)
    local.multiplyToRef(root, world)
    clasps(world)
    Matrix.TranslationToRef(0, -0.17 * ease(age, 0.4, 0.8), 0, local)
    local.multiplyToRef(root, world)
    glow(world)
    count++
  }
  function sync() {
    for (const mesh of parts) {
      if (mesh.isEnabled() !== !!count) mesh.setEnabled(count > 0)
      if (!count) continue
      mesh.thinInstanceCount = count
      mesh.thinInstanceBufferUpdated('matrix')
    }
    count = 0
  }
  return { render, sync }
}
