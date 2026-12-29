import {
  Color3,
  Constants,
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
  const steel = 0x9ca5af,
    bevel = 0xebf2fa,
    black = 0x241e21,
    red = 0x992d18,
    brass = 0xeaa340
  function vertex(radius: number, angle: number, y: number, color: number) {
    positions.push(radius * Math.sin(angle), y, radius * Math.cos(angle))
    colors.push((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, 1)
  }
  function band(
    inner: number,
    top: number,
    outer: number,
    bottom: number,
    n: number,
    color: number,
    slot = 0,
  ) {
    for (let i = 0; i < n; i++) {
      const base = positions.length / 3,
        a = (turn * i) / n,
        b = (turn * (i + 1)) / n
      const finish = slot && i % 4 < 2 ? slot : color
      vertex(inner, a, top, finish)
      vertex(inner, b, top, finish)
      vertex(outer, b, bottom, finish)
      vertex(outer, a, bottom, finish)
      if (inner) indices.push(base, base + 1, base + 2)
      if (outer) indices.push(base, base + 2, base + 3)
    }
  }
  band(0, 0.15, 0.105, 0.15, 6, black)
  band(0.105, 0.15, 0.126, 0.132, 6, brass)
  band(0.126, 0.132, 0.126, 0.088, 6, steel)
  band(0.1, 0.088, 0.23, 0.088, 32, brass)
  band(0.23, 0.088, 0.26, 0.055, 32, red)
  band(0.26, 0.055, 0.36, 0.055, 48, black, red)
  band(0.36, 0.055, 0.386, 0.034, 48, bevel)
  band(0.386, 0.034, 0.53, 0.034, 48, red, black)
  band(0.53, 0.034, 0.55, 0.016, 48, black)
  band(0.55, 0.016, 0.69, 0.016, 48, steel)
  band(0.69, 0.016, 0.71, -0.018, 48, bevel)
  band(0.71, -0.018, 0.26, -0.045, 48, steel)
  band(0.26, -0.045, 0, -0.045, 32, black)
  for (let i = 0; i < 16; i++) {
    const a = (i * turn) / 16,
      base = positions.length / 3
    for (const side of [1, -1]) {
      vertex(0.68, a, side * 0.018, steel)
      vertex(0.68, a + 0.31, side * 0.018, steel)
      vertex(0.89, a + 0.425, side * 0.006, bevel)
      vertex(0.84, a + 0.247, side * 0.012, bevel)
    }
    for (const face of [
      [0, 1, 2, 3],
      [7, 6, 5, 4],
      [1, 5, 6, 2],
      [2, 6, 7, 3],
      [3, 7, 4, 0],
    ]) {
      const [a, b, c, d] = face
      indices.push(base + a, base + b, base + c, base + a, base + c, base + d)
    }
  }
  VertexData.ComputeNormals(positions, indices, normals)
  const geometry = new VertexData()
  Object.assign(geometry, { positions, indices, normals, colors })
  geometry.applyToMesh(mesh)
  const mat = new StandardMaterial('Oil tempered steel', scene)
  mat.specularColor.set(0.53, 0.56, 0.63)
  mat.specularPower = 38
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
