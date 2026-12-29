import {
  Color3,
  Material,
  Matrix,
  Mesh,
  type Scene,
  StandardMaterial,
  VertexData,
} from '@babylonjs/core'
import type { Session } from '../house/rules'
import { preferences } from '../tour/preferences'
import type { Ironworks, Vec } from './castings'
import type { Finishes } from './forges'

const segments = 24
// Radius, depth from the cabinet face, suspension travel and surface tint.
const profile: [number, number, number, string][] = [
  [0.93, 0.145, 0, '#15131b'],
  [0.907, 0.182, 0.04, '#34313b'],
  [0.862, 0.19, 0.12, '#514f54'],
  [0.82, 0.163, 0.48, '#292631'],
  [0.79, 0.106, 1, '#161520'],
  [0.75, 0.098, 1, '#65616a'],
  [0.69, 0.057, 1, '#45424d'],
  [0.55, -0.02, 1, '#393642'],
  [0.38, -0.073, 1, '#201c27'],
  [0.34, -0.076, 1, '#b38048'],
  [0.318, -0.063, 1, '#ffc77b'],
  [0.303, -0.06, 1, '#312d34'],
  [0.27, 0.007, 1, '#514d53'],
  [0.208, 0.056, 1, '#7b7370'],
  [0.118, 0.086, 1, '#948a82'],
  [0, 0.098, 1, '#ab9e8d'],
]

function stroke(age: number) {
  return Math.sin(age * 46) * Math.exp(-13 * age)
}

function diaphragms(scene: Scene, mounts: number[], s: Finishes) {
  const mesh = new Mesh('Signal cones', scene)
  const paper = new StandardMaterial('Pressed fibre', scene)
  paper.specularColor.set(0.14, 0.13, 0.12)
  paper.diffuseTexture = s.grate.diffuseTexture
  paper.specularTexture = s.steel.diffuseTexture
  paper.specularPower = 36
  mesh.material = paper
  mesh.sideOrientation = Material.CounterClockWiseSideOrientation
  mesh.receiveShadows = true
  mesh.isPickable = false
  const data = new VertexData()
  const uvs: number[] = []
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    normals: number[] = []
  for (const [j, [radius, depth, , tint]] of profile.entries()) {
    const color = Color3.FromHexString(tint).scale(2.08)
    for (let i = 0; i < (radius ? segments : 1); i++) {
      const a = (i * 2 * Math.PI) / segments
      positions.push(radius * Math.cos(a), radius * Math.sin(a), depth)
      uvs.push(1.11 * radius * Math.cos(a) + 0.5, 0.74 * radius * Math.sin(a) + 0.5)
      colors.push(color.r, color.g, color.b, 1)
    }
    if (!j) continue
    const previous = (j - 1) * segments
    for (let i = 0; i < segments; i++) {
      const p = previous + i,
        q = previous + ((i + 1) % segments)
      indices.push(p, q, radius ? p + segments : j * segments)
      if (radius) indices.push(q, q + segments, p + segments)
    }
  }
  const rightHanded = { useRightHandedSystem: true }
  VertexData.ComputeNormals(positions, indices, normals, rightHanded)
  const moving = new Float32Array(positions)
  const lighting = new Float32Array(normals)
  data.uvs = uvs
  data.positions = moving
  data.indices = indices
  data.colors = colors
  data.normals = lighting
  data.applyToMesh(mesh, true)
  mesh.thinInstanceSetBuffer('matrix', new Float32Array(mounts), 16, true)
  let last = 0
  return (g: Session) => {
    if (preferences.reduced) return
    let travel = g.kick > 0 ? 0.035 * stroke(0.31 - g.kick) : 0
    for (const fx of g.run.fx) if (fx.kind === 'ring') travel += 0.065 * stroke(fx.time)
    travel = Math.max(-0.047, Math.min(0.067, travel))
    if (travel === last) return
    last = travel
    for (let i = 0; i < moving.length / 3; i++) {
      const ring = profile[Math.floor(i / segments)]
      moving[3 * i + 2] = ring[1] + ring[2] * travel
    }
    VertexData.ComputeNormals(moving, indices, lighting, rightHanded)
    mesh.updateVerticesData('position', moving)
    mesh.updateVerticesData('normal', lighting)
  }
}

export type Driver = (x: number, y: number, z: number, side: number, size: number) => void

export function drivers(k: Ironworks, s: Finishes, scene: Scene) {
  const mounts: number[] = []
  const driver: Driver = (x, y, z, side, size) => {
    const hub = (depth: number): Vec => [x, y, z + side * depth]
    k.pipe(s.chain, hub(-0.15), hub(0.095), 1.06 * size, 1.05 * size, '#c6b7b0', segments, false)
    k.pipe(s.steel, hub(0.095), hub(0.145), 1.05 * size, 1.024 * size, '#efdfcd', segments, false)
    k.pipe(s.bronze, hub(0.145), hub(0.158), 1.024 * size, 0.923 * size, '#ffd5ab', segments, false)
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4
      const u = x + Math.cos(a) * size * 0.975,
        v = y + Math.sin(a) * size * 0.975
      k.pipe(
        s.chain,
        [u, v, z + side * 0.144],
        [u, v, z + side * 0.179],
        0.048,
        0.042,
        '#cccccf',
        6,
      )
    }
    const mount = Matrix.Scaling(side * size, size, side)
    mount.setTranslationFromFloats(...k.project([x, y, z]))
    mounts.push(...mount.asArray())
  }
  return { driver, finish: () => diaphragms(scene, mounts, s) }
}
