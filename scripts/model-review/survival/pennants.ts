import { Color3, Material, Mesh, type Scene, Vector3, VertexData } from '@babylonjs/core'
import type { Ironworks } from './castings'
import type { Finishes } from './forges'
import { stream } from './land'

const cols = 24
const rows = 16
const panel = (cols + 1) * (rows + 1)

function ease(t: number) {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

export function pennants(scene: Scene, s: Finishes, k: Ironworks, heading = 0) {
  const orchard = heading !== 0
  const { offset, top, depth, width, drop, inkColor, seed, phaseOffset } = orchard
    ? {
        offset: 10,
        top: 19,
        depth: 4.7,
        width: 3.8,
        drop: 11,
        inkColor: '#75253c',
        seed: 71213,
        phaseOffset: 1.28,
      }
    : {
        offset: 19.4,
        top: 19.1,
        depth: -24.84,
        width: 4.1,
        drop: 8.52,
        inkColor: '#ae3027',
        seed: 982313,
        phaseOffset: 0,
      }
  const red = Color3.FromHexString(inkColor).scale(2.15)
  const trim = Color3.FromHexString('#ffefbe').scale(3.55)
  const roll = stream(seed)
  const positions = new Float32Array(panel * 4 * 3)
  const normals = new Float32Array(positions.length)
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const tears = Array.from({ length: 2 * (cols + 1) }, () => roll() ** 5 * 1.65)

  for (const side of [-1, 1]) {
    const x = side * offset
    k.pipe(s.chain, [x - width * 0.59, top, depth], [x + width * 0.59, top, depth], 0.17)
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const border = Math.min(i, cols - i)
        const ink = border === 1 || border === 2 ? trim : red
        const shade = 1 - (0.22 * j) / rows
        colors.push(ink.r * shade, ink.g * shade, ink.b * shade, 1)
        uvs.push((2.16 * i) / cols, 1.71 * (1 - j / rows))
        if (!i || !j) continue
        const c = colors.length / 4 - 1
        const b = c - cols - 1
        indices.push(c - 1, c, b, c - 1, b, b - 1)
      }
    }
  }
  const front = 2 * panel
  for (let i = indices.length - 1; i >= 0; i--) indices.push(indices[i] + front)
  const mesh = new Mesh(orchard ? 'Orchard pennants' : 'Stage pennants', scene)
  mesh.position.set(...k.project([0, 0, 0]))
  mesh.rotation.y = heading
  mesh.material = s.caseSkin
  mesh.sideOrientation = Material.CounterClockWiseSideOrientation
  mesh.isPickable = false
  mesh.receiveShadows = true

  function pose(time: number) {
    for (let n = 0; n < 2; n++) {
      const side = n * 2 - 1
      const phase = n * 2.71 + phaseOffset
      for (let j = 0; j <= rows; j++) {
        const v = j / rows
        const t = time - 0.94 * Math.min(v, 0.65) - 0.18 * side
        const gust = Math.sin(1.71 * t + phase) * (0.66 + 0.34 * Math.sin(0.82 * t))
        const swing = side * width * 0.19 + gust * 0.66 + 0.14 * Math.sin(t * 3.8 + phase)
        for (let i = 0; i <= cols; i++) {
          const u = i / cols
          const p = 3 * (panel * n + j * (cols + 1) + i)
          const tear = tears[n * (cols + 1) + i] * v ** 4
          const fall = v * drop - tear - 0.24 * v * v * gust * gust
          const wave = Math.sin(23 * u + phase + 1.73 * v + 0.8 * gust)
          const curl = Math.sin(3.9 * t - 5 * u + phase)
          // The stage hem rolls forward below the crest and over the organ pipes.
          const flare = orchard ? ease(fall / 8.9) : ease((fall - 4.96) / 1.86)
          const fold = (0.13 + 0.09 * flare) * wave + v * v * (0.22 * curl + 0.23 * gust)
          const length = fall / drop
          const sway = length < 0.5 ? length * length : length - 0.25
          positions[p] = side * offset + width * (u - 0.5) + sway * 1.33 * (swing + 0.12 * curl)
          positions[p + 1] = top - fall
          positions[p + 2] = depth + 2.05 * flare + ease(v * 6) * fold
        }
      }
    }
    positions.copyWithin(front * 3, 0, front * 3)
    VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true })
  }

  pose(0)
  mesh.setVerticesData('position', positions, true)
  mesh.setVerticesData('normal', normals, true)
  mesh.setVerticesData('color', colors.concat(colors))
  mesh.setVerticesData('uv', uvs.concat(uvs))
  mesh.setIndices(indices)
  mesh.freezeWorldMatrix()
  // Keep the entire swing in world bounds, even after a local vertex buffer update.
  const span = offset + width / 2 + 1.8
  mesh
    .getBoundingInfo()
    .reConstruct(
      new Vector3(-span, top - drop, depth - 0.75),
      new Vector3(span, top, depth + 2.8),
      mesh.getWorldMatrix(),
    )
  let previous = 0
  return (time: number) => {
    if (time === previous) return
    previous = time
    pose(time)
    mesh.updateVerticesData('position', positions)
    mesh.updateVerticesData('normal', normals)
  }
}
