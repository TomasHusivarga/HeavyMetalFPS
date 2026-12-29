import { Matrix, type Mesh, type Scene } from '@babylonjs/core'
import { workshop } from '../house/steel'
import { ironworks, type Vec } from './castings'

const iron = '#393a42',
  edge = '#898986',
  brass = '#986038',
  soot = '#17141a',
  red = '#751d14',
  steel = '#cbc4b7'

type Shape = 'shell' | 'tooth' | 'plate' | 'joint'

function centered(mesh: Mesh) {
  const c = mesh.getBoundingInfo().boundingBox.center
  const p = mesh.getVerticesData('position')
  if (!p) throw new Error(`Missing vertices on ${mesh.name}`)
  let radius = 0
  for (let i = 0; i < p.length; i += 3)
    radius = Math.max(radius, Math.hypot(p[i] - c.x, p[i + 1] - c.y, p[i + 2] - c.z))
  const s = 0.5 / radius
  mesh.bakeTransformIntoVertices(Matrix.Scaling(s, s, s).setTranslation(c.scale(-s)))
  return mesh
}

export function shardMeshes(scene: Scene): Record<Shape, Mesh> {
  const metal = workshop(scene).mat('Broken fittings', '#ffffff')
  metal.specularColor.set(0.54, 0.51, 0.47)
  metal.specularPower = 48
  const { quad, pipe, finish } = ironworks(scene)
  const fragment = (name: string) => centered(finish(name, false)[0])

  function fold(
    rows: [y: number, left: number, right: number, z: number, depth: number, paint: string][],
  ) {
    let last: Vec[] = []
    for (const [y, l, r, z, d, paint] of rows) {
      const row: Vec[] = [
        [l, y, z],
        [r, y, z],
        [r, y, z - d],
        [l, y, z - d],
      ]
      if (!last.length) quad(metal, row[3], row[2], row[1], row[0], paint)
      else {
        const colors = [paint, edge, iron, brass]
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4
          quad(metal, last[i], last[j], row[j], row[i], colors[i], 1, 1, 0.66)
        }
      }
      last = row
    }
    quad(metal, last[0], last[1], last[2], last[3], steel)
  }

  fold([
    [-0.38, -0.31, -0.1, -0.07, 0.08, edge],
    [-0.22, -0.36, 0.26, 0.1, 0.1, iron],
    [-0.15, -0.37, 0.3, 0.14, 0.1, brass],
    [0.09, -0.35, 0.28, 0.17, 0.1, red],
    [0.24, -0.25, 0.21, 0.1, 0.1, red],
    [0.34, -0.09, 0.16, -0.06, 0.09, edge],
    [0.38, 0.07, 0.1, -0.35, 0.02, iron],
  ])
  for (const x of [-0.24, 0.17])
    pipe(metal, [x, -0.04, 0.1], [x, -0.04, 0.206], 0.061, 0.042, edge, 6)
  const shell = fragment('Torn pauldron')

  fold([
    [-0.44, -0.17, 0.16, 0.13, 0.26, iron],
    [-0.28, -0.2, 0.19, 0.15, 0.3, soot],
    [-0.21, -0.18, 0.17, 0.14, 0.28, brass],
    [0.06, -0.16, 0.11, 0.09, 0.19, '#b8a47f'],
    [0.29, -0.06, 0.12, 0, 0.11, '#dccaa3'],
    [0.51, 0.23, 0.24, -0.11, 0.01, steel],
  ])
  pipe(metal, [0, -0.34, -0.17], [0, -0.34, 0.17], 0.067, 0.063, edge, 6)
  const tooth = fragment('Jaw fang')

  fold([
    [-0.32, -0.37, 0.22, 0.05, 0.11, iron],
    [-0.19, -0.29, 0.39, 0.05, 0.11, iron],
    [-0.1, -0.41, 0.39, 0.05, 0.11, red],
    [0.03, -0.32, 0.39, 0.09, 0.15, iron],
    [0.16, -0.38, 0.39, 0.05, 0.11, edge],
    [0.26, -0.17, 0.39, 0.05, 0.11, red],
    [0.31, -0.14, 0.33, 0.03, 0.09, edge],
  ])
  for (const [x, y] of [
    [0.27, 0.18],
    [0.27, -0.16],
    [-0.2, -0.16],
  ]) {
    pipe(metal, [x, y, -0.08], [x, y, 0.082], 0.09, 0.09, soot, 8)
    pipe(metal, [x, y, 0.07], [x, y, 0.126], 0.068, 0.054, brass, 6)
  }
  const plate = fragment('Buckled cheek plate')

  pipe(metal, [0, -0.45, 0], [0, -0.02, 0], 0.16, 0.15, iron, 8)
  pipe(metal, [0, -0.15, 0], [0, -0.06, 0], 0.19, 0.19, brass, 8)
  pipe(metal, [0, -0.04, 0], [0, 0.34, 0], 0.085, 0.085, steel, 8, false)
  pipe(metal, [0, 0.35, -0.14], [0, 0.35, 0.14], 0.143, 0.143, soot, 8)
  pipe(metal, [0, 0.35, -0.16], [0, 0.35, 0.16], 0.08, 0.08, edge, 6)
  pipe(metal, [0.1, -0.33, 0], [0.29, -0.21, 0.06], 0.047, 0.043, '#b42918', 5)
  pipe(metal, [0.27, -0.23, 0.06], [0.3, 0.08, 0.16], 0.044, 0.035, '#b42918', 5)
  pipe(metal, [0.3, 0.07, 0.16], [0.27, 0.16, 0.2], 0.02, 0.015, '#cc8140', 5)
  const joint = fragment('Sheared ram')
  return { shell, tooth, plate, joint }
}

export function studMesh(scene: Scene): Mesh {
  const metal = workshop(scene).mat('Driver steel', '#ffffff')
  metal.specularColor.set(0.74, 0.72, 0.69)
  const { pipe, quad, finish } = ironworks(scene)
  pipe(metal, [0, 0, 0.014], [0, 0, 0.038], 0.102, 0.104, edge, 12, false)
  pipe(metal, [0, 0, 0.038], [0, 0, 0.078], 0.104, 0.057, iron, 12, false)
  pipe(metal, [0, 0, 0.074], [0, 0, 0.115], 0.061, 0.055, brass, 8)
  function flute(i: number, z: number, r: number): Vec {
    const angle = (i * Math.PI) / 6
    return [r * Math.cos(angle), r * Math.sin(angle), z]
  }
  const lip = (j: number) => flute(j, 0.014, 0.102)
  const rim = (j: number) => flute(j, 0, 0.088)
  const ring = (j: number) => flute(j, 0, 0.067)
  const key = (j: number) => flute(j, 0.003, j % 2 ? 0.052 : 0.035)
  for (let i = 0; i < 12; i++) {
    const n = i + 1
    quad(metal, lip(i), rim(i), rim(n), lip(n), steel)
    quad(metal, rim(i), ring(i), ring(n), rim(n), iron)
    quad(metal, ring(i), key(i), key(n), ring(n), '#fc6c19')
    quad(metal, key(i), flute(i, 0.022, 0.002), flute(n, 0.022, 0.002), key(n), soot)
    const a = i % 2 ? 0.031 : 0.043,
      b = i % 2 ? 0.043 : 0.031
    const l = flute(i, 0.84, a),
      r = flute(i + 1, 0.84, b)
    quad(metal, flute(i, 0.1, a), flute(i + 1, 0.1, b), r, l, i % 2 ? steel : iron)
    quad(metal, l, r, flute(i + 1, 1, 0.001), flute(i, 1, 0.001), i % 2 ? edge : steel)
  }
  return finish('Stud Driver spike', false)[0]
}
