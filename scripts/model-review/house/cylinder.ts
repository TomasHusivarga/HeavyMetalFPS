import { type AbstractMesh, Material, Mesh, type TransformNode, VertexData } from '@babylonjs/core'
import { type Game, jawEject, jawSeat } from './rules'

type Profile = [z: number, radius: number, light: number][]

function turnBrass(source: AbstractMesh, name: string, profile: Profile) {
  const mesh = new Mesh(name, source.getScene())
  const data = new VertexData()
  const positions: number[] = [],
    colors: number[] = [],
    uvs: number[] = [],
    indices: number[] = []
  const sides = 18
  for (const [j, [z, r, light]] of profile.entries()) {
    for (let i = 0; i <= sides; i++) {
      const t = (2 * Math.PI * i) / sides
      const k = positions.length / 3,
        prev = k - sides - 1
      positions.push(0.001 * r * Math.cos(t), 0.001 * r * Math.sin(t), 0.001 * z)
      colors.push(light, light, light, 1)
      uvs.push(i / sides, z / 80)
      if (j && i) {
        if (profile[j - 1][1]) indices.push(prev - 1, prev, k)
        if (r) indices.push(prev - 1, k, k - 1)
      }
    }
  }
  const normals: number[] = []
  VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true })
  data.positions = positions
  data.indices = indices
  data.normals = normals
  data.colors = colors
  data.uvs = uvs
  data.applyToMesh(mesh)
  mesh.sideOrientation = Material.CounterClockWiseSideOrientation
  mesh.isPickable = false
  mesh.renderingGroupId = 2
  mesh.material = source.material
  return mesh
}

export function cylinder(rounds: TransformNode[], loader: TransformNode, brass: AbstractMesh) {
  const hull = turnBrass(brass, 'Spent case', [
    [0, 10.3, 0.06],
    [-30, 10.3, 0.12],
    [-33.8, 10.3, 0.17],
    [-34, 10.6, 0.55],
    [-34, 11.7, 1.3],
    [-33.6, 11.8, 0.68],
    [-30, 11.8, 0.48],
    [-26, 11.8, 0.94],
    [-5, 11.8, 1.13],
    [-4.5, 11.5, 0.9],
    [-4, 10.8, 0.5],
    [-2.2, 10.8, 0.48],
    [-1, 11.8, 1.2],
    [0, 11.8, 0.95],
  ])
  const fresh = turnBrass(brass, 'Speedloader round', [
    [-38, 0, 0.39],
    [-37.8, 6, 0.62],
    [-34.6, 10.1, 0.66],
    [-33, 10.1, 0.66],
    [-33, 11.7, 1.08],
    [-32.6, 11.8, 0.98],
    [-5, 11.8, 1.08],
    [-4.5, 10.8, 0.58],
    [-2, 10.8, 0.6],
    [-1, 12.2, 1.1],
    [0, 12.2, 1.14],
  ])
  const primer = turnBrass(brass, 'Struck primer', [
    [2.8, 4.7, 0.32],
    [3.75, 4.7, 0.4],
    [3.92, 4.4, 0.74],
    [3.92, 2.4, 0.82],
    [3.4, 1.35, 0.2],
    [3.12, 0, 0.03],
  ])
  const chambers = rounds.map((round, i) => {
    const seat = round.position.clone()
    const shell = i ? hull.clone('Spent case ' + i, round, true) : hull
    shell.parent = round
    const cartridge = i ? fresh.clone('Speedloader round ' + i, loader, true) : fresh
    cartridge.parent = loader
    cartridge.position.set(seat.x, seat.y, 0)
    const cap = round.getChildMeshes().find((m) => m.name.endsWith('_edge'))
    if (!cap) throw new Error('Missing primer')
    const struck = i ? primer.clone('Struck primer ' + i, round, true) : primer
    struck.parent = round
    return { round, seat, shell, cartridge, cap, struck }
  })
  return (g: Game) => {
    const incoming = g.reload > jawSeat ? Math.min(6 - g.loaded, g.reserve) : 0
    brass.isVisible = incoming === 6
    const time = g.reload ? jawEject - g.reload : -1
    const turn = ((g.shots % 6) * Math.PI) / 3
    for (let i = 0; i < 6; i++) {
      const { round, seat, shell, cartridge, cap, struck } = chambers[i]
      const slot = (i + 6 - (g.shots % 6)) % 6
      const spent = slot >= 6 - g.jawSpent
      const toss = time - i * 0.005
      const eject = spent && toss > 0 && toss < 0.29
      cartridge.setEnabled(incoming !== 6 && i >= g.loaded && i < g.loaded + incoming)
      round.setEnabled(slot < g.loaded || (spent && toss < 0.29))
      shell.setEnabled(eject)
      cap.isVisible = !spent
      struck.isVisible = spent
      round.position.copyFrom(seat)
      round.rotation.setAll(0)
      if (!eject) continue
      const free = Math.max(0, toss - 0.041)
      const x = -free * (0.62 + i * 0.14),
        y = free * (0.42 + i * 0.08) - 7.4 * free * free
      round.position.x += x * Math.cos(turn) + y * Math.sin(turn)
      round.position.y += y * Math.cos(turn) - x * Math.sin(turn)
      round.position.z += toss * (0.98 - 0.56 * toss)
      round.rotation.set(free * (9 + i), free * (i % 2 ? 7 : -6), free * (i - 3))
    }
  }
}
