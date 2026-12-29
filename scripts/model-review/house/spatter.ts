import { Mesh, type Scene, VertexData } from '@babylonjs/core'

export function spatter(scene: Scene, variant: number, trail = false) {
  const mesh = new Mesh('spatter', scene)
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  function vertex(x: number, z: number, height: number, tint: number) {
    positions.push(x, height, z)
    colors.push(tint, tint, tint, 1)
    return positions.length / 3 - 1
  }
  // Keep the decorative pattern stable without consuming the combat random stream.
  let seed = 9241 + variant * 17137
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function run() {
    const widths = [0.26, 0.35, 0.22, 0.18, 0.21, 0.13, 0.14, 0.19, 0.39, 0.46, 0.31, 0.09]
    for (const [i, width] of widths.entries()) {
      const z = i / (widths.length - 1) - 0.5
      const x = 0.08 * Math.sin(i * 1.24)
      const left = vertex(x - width, z, 0, 0.81)
      vertex(x, z, 0.001 + width * 0.004, 0.36)
      vertex(x + width, z, 0, 0.72)
      if (i === 0) continue
      for (const a of [left, left + 1]) indices.push(a - 3, a - 2, a, a, a - 2, a + 1)
    }
  }
  function splash() {
    const count = 72
    const phase = variant * 2.37
    const center = vertex(0, 0, 0.0015, 0.32)
    let finger = 2
    for (let i = 0; i < count; i++) {
      const angle = phase + (i * Math.PI * 2) / count
      const x = Math.cos(angle),
        z = Math.sin(angle)
      const lobe = 0.05 * Math.sin(3 * angle) + 0.037 * Math.sin(7 * angle + phase)
      let r = 0.24 + lobe + random() * 0.084
      if (i === finger) {
        r = 0.4 + random() * 0.16
        finger += 3 + Math.floor(random() * 6)
      }
      const inside = r * (0.73 + random() * 0.2)
      const a = vertex(x * inside, z * inside, 0.001 + random() * 0.002, 0.37 + random() * 0.31)
      vertex(x * r, z * r, 0, 0.79 + random() * 0.21)
      const b = i === count - 1 ? center + 1 : a + 2
      indices.push(center, a, b, a, a + 1, b, b, a + 1, b + 1)
    }
    for (let i = 0; i < 30; i++) {
      const angle = phase + random() * Math.PI * 2
      const x = Math.cos(angle),
        z = Math.sin(angle)
      const r = 0.34 + random() * 0.23
      const width = 0.007 + random() ** 2 * 0.028
      const length = width * (1.1 + random() * 1.8)
      const c = vertex(x * r, z * r, 0.001, 0.49)
      for (let j = 0; j < 6; j++) {
        const t = (j * Math.PI) / 3
        const along = Math.min(0.61, r + length * Math.cos(t))
        const side = width * Math.sin(t) * (1 + 0.47 * Math.cos(t))
        vertex(x * along - z * side, z * along + x * side, 0, 0.91)
        indices.push(c, c + j + 1, c + ((j + 1) % 6) + 1)
      }
    }
  }
  if (trail) run()
  else splash()
  const data = new VertexData()
  data.positions = positions
  data.colors = colors
  data.indices = indices
  data.normals = []
  VertexData.ComputeNormals(positions, indices, data.normals)
  data.applyToMesh(mesh)
  return mesh
}
