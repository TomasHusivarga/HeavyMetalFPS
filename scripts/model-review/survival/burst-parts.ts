import {
  Color3,
  Constants,
  Material,
  Matrix,
  Mesh,
  MeshBuilder,
  Quaternion,
  type Scene,
  StandardMaterial,
  Vector3,
  VertexData,
} from '@babylonjs/core'

const turn = Math.PI * 2

export function halo(scene: Scene) {
  const mesh = new Mesh('Razor Halo', scene)
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    normals: number[] = []
  const steel = 0x939ca5,
    bevel = 0xd9dfe1,
    iron = 0x434047,
    black = 0x201c20,
    red = 0x9e301c,
    brass = 0xe9aa54
  type Point = [number, number, number]
  function point(radius: number, angle: number, y: number): Point {
    return [radius * Math.sin(angle), y, radius * Math.cos(angle)]
  }
  function face(color: number, ...points: Point[]) {
    const base = positions.length / 3
    for (const [x, y, z] of points) {
      positions.push(x, y, z)
      colors.push((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, 1)
    }
    indices.push(base, base + 1, base + 2)
    if (points.length === 4) indices.push(base, base + 2, base + 3)
  }

  const teeth = 16,
    pitch = turn / teeth
  function hub(j: number) {
    const angle = j * pitch * 2
    return [
      point(0.065, angle, 0.119),
      point(0.065, angle, 0.15),
      point(0.115, angle, 0.15),
      point(0.138, angle, 0.129),
      point(0.138, angle, 0.098),
    ]
  }
  function profile(j: number) {
    const angle = (j * pitch) / 2,
      cut = j % 4 === 1 || j % 4 === 2 ? 0.032 : 0
    return [
      point(0.206, angle, 0.098),
      point(0.231, angle, 0.087),
      point(0.24, angle, 0.06),
      point(0.32, angle, 0.06),
      point(0.351, angle, 0.071),
      point(0.382, angle, 0.054),
      point(0.405, angle, 0.048 - cut),
      point(0.502, angle, 0.048 - cut),
      point(0.53, angle, 0.04),
      point(0.556, angle, 0.017),
      point(0.621, angle, 0.023),
      point(0.68, angle + (j % 2 ? 0.11 : 0), 0.018),
    ]
  }
  function strip(left: Point[], right: Point[], finishes: number[]) {
    for (const [k, color] of finishes.entries()) {
      face(color, left[k], left[k + 1], right[k + 1], right[k])
    }
  }
  const rings = Array.from({ length: teeth * 2 + 1 }, (_, j) => profile(j))
  for (let i = 0; i < teeth / 2; i++) {
    const left = hub(i),
      right = hub(i + 1)
    face(black, [0, 0.119, 0], left[0], right[0])
    strip(left, right, [iron, brass, 0xffd385, iron])
    const [a, b, c, d, e] = rings.slice(i * 4, i * 4 + 5).map((row) => row[0])
    face(black, left[4], a, b, c)
    face(black, left[4], c, right[4])
    face(black, right[4], c, d, e)
  }
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * pitch) / 2,
      b = a + pitch / 2
    const slot = i % 4 === 1,
      worn = i % 7 === 0 || i % 11 === 0
    const left = rings[i],
      right = rings[i + 1]
    strip(left, right, [
      steel,
      brass,
      red,
      worn ? steel : 0xb54022,
      bevel,
      slot ? iron : red,
      slot ? black : red,
      slot ? iron : 0xba4828,
      iron,
      0x626671,
      worn ? 0x87909b : steel,
    ])

    const l = left[left.length - 1],
      r = right[right.length - 1],
      lo: Point = [l[0], -0.018, l[2]],
      ro: Point = [r[0], -0.018, r[2]],
      u = point(0.26, a, -0.045),
      v = point(0.26, b, -0.045)
    face(iron, lo, u, v, ro)
    face(black, u, [0, -0.045, 0], v)
    if (i % 2) {
      face(iron, l, lo, ro, r)
      continue
    }

    const heel = point(0.795, a + 0.19, 0.021),
      edge = point(0.825, a + 0.39, 0.021),
      back = point(0.84, a + 0.247, 0.012),
      tip = point(0.89, a + 0.425, 0.006),
      backLow = point(0.84, a + 0.247, -0.012),
      tipLow = point(0.89, a + 0.425, -0.006)
    face(worn ? 0x8e9296 : steel, l, heel, edge, r)
    face(worn ? 0xc3c7c9 : bevel, heel, back, tip, edge)
    face(iron, lo, ro, tipLow, backLow)
    face(iron, heel, l, lo, backLow)
    face(steel, back, heel, backLow)
    face(steel, tip, back, backLow, tipLow)
    face(bevel, edge, tip, tipLow)
    face(iron, r, edge, tipLow, ro)
  }
  VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true })
  const geometry = new VertexData()
  Object.assign(geometry, { positions, indices, normals, colors })
  geometry.applyToMesh(mesh)
  mesh.sideOrientation = Material.CounterClockWiseSideOrientation
  const mat = new StandardMaterial('Oil tempered steel', scene)
  mat.specularColor.set(0.39, 0.42, 0.47)
  mat.specularPower = 26
  mat.emissiveColor.set(0.24, 0.23, 0.21)
  mesh.material = mat
  mesh.isPickable = false
  mesh.isVisible = false
  return mesh
}

export function splinters(scene: Scene, capacity: number, hot: boolean) {
  const name = hot ? 'Discharge' : 'Spall'
  const mesh = MeshBuilder.CreateIcoSphere(name, { radius: 0.5, subdivisions: 1 }, scene)
  const mat = new StandardMaterial(name, scene)
  mat.specularColor.setAll(0)
  if (hot) {
    mat.disableLighting = true
    mat.emissiveColor = Color3.White()
    mat.alphaMode = Constants.ALPHA_ADD
    mat.transparencyMode = StandardMaterial.MATERIAL_ALPHABLEND
  } else mat.emissiveColor.setAll(0.28)
  mesh.material = mat
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.isVisible = false
  const transforms = new Float32Array(16 * capacity),
    colors = new Float32Array(4 * capacity)
  mesh.thinInstanceSetBuffer('matrix', transforms, 16, false)
  mesh.thinInstanceSetBuffer('color', colors, 4, false)
  const scale = new Vector3(),
    position = new Vector3(),
    rotation = new Quaternion(),
    matrix = new Matrix()
  let used = 0
  function line(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    w: number,
    width: number,
    color: number,
    alpha = 1,
  ) {
    if (used === capacity || width <= 0 || alpha <= 0) return
    const dx = u - x,
      dy = v - y,
      dz = w - z,
      length = Math.sqrt(dx * dx + dy * dy + dz * dz)
    if (length < 0.0001) return
    scale.set(width, width, length * 1.14)
    position.set((x + u) * 0.5, (y + v) * 0.5, (z + w) * 0.5)
    Quaternion.RotationYawPitchRollToRef(
      Math.atan2(dx, dz),
      -Math.atan2(dy, Math.hypot(dx, dz)),
      0,
      rotation,
    )
    Matrix.ComposeToRef(scale, rotation, position, matrix)
    matrix.copyToArray(transforms, 16 * used)
    const k = 4 * used++
    colors[k] = (color >> 16) / 255
    colors[k + 1] = ((color >> 8) & 255) / 255
    colors[k + 2] = (color & 255) / 255
    colors[k + 3] = alpha
  }
  function sync() {
    mesh.isVisible = used > 0
    if (!used) return
    mesh.thinInstanceCount = used
    mesh.thinInstanceBufferUpdated('matrix')
    mesh.thinInstanceBufferUpdated('color')
    used = 0
  }
  return { line, sync }
}
