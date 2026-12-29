import {
  type AbstractMesh,
  BoundingBox,
  Material,
  Matrix,
  Mesh,
  type PickingInfo,
  Quaternion,
  Ray,
  type Scene,
  StandardMaterial,
  Vector3 as V,
  VertexData,
} from '@babylonjs/core'
import type { Point } from '../house/map.ts'
import type { Game } from '../house/rules.ts'
import { altitude } from './land.ts'

const limit = 96

function crater(scene: Scene) {
  const mesh = new Mesh('Slug dent', scene)
  const data = new VertexData()
  const positions = [0, 0, 0.008],
    indices: number[] = [],
    colors = [0.014, 0.011, 0.01, 1]
  const count = 14
  for (let i = 0; i < count; i++) {
    const a = (2 * Math.PI * i) / count
    const x = Math.cos(a),
      y = Math.sin(a)
    const tear = 0.93 + 0.12 * Math.sin(5.3 * i) + 0.085 * Math.cos(2.8 * i)
    const lip = 0.47 + 0.23 * Math.cos(a + 0.8) + 0.11 * Math.sin(i * 3.1)
    function add(r: number, z: number, red: number, green: number, blue: number) {
      positions.push(x * r * tear, y * r * tear, z)
      colors.push(red, green, blue, 1)
    }
    add(0.39, 0.014, 0.026, 0.014, 0.009)
    add(0.54, 0.089, lip, 0.72 * lip, 0.48 * lip)
    add(0.62, 0.061, 0.17, 0.104, 0.076)
    add(i % 4 === 2 ? 1.18 : 0.82, 0.01, 0.068, 0.04, 0.031)
    const k = 1 + 4 * i,
      next = 1 + 4 * ((i + 1) % count)
    indices.push(0, k, next)
    for (let j = 0; j < 3; j++)
      indices.push(k + j, k + j + 1, next + j, next + j, k + j + 1, next + j + 1)
  }
  const normals: number[] = []
  VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true })
  Object.assign(data, { positions, indices, colors, normals })
  data.applyToMesh(mesh)
  const mat = new StandardMaterial('Torn metal', scene)
  mat.specularColor.set(0.12, 0.11, 0.1)
  mat.specularPower = 21
  mat.zOffset = -1
  mat.zOffsetUnits = -1
  mesh.sideOrientation = Material.CounterClockWiseSideOrientation
  mesh.material = mat
  mesh.isPickable = mesh.isVisible = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.receiveShadows = true
  return mesh
}

function floorNormal(p: Point) {
  return new V(
    altitude(p.x - 0.04, p.z) - altitude(p.x + 0.04, p.z),
    0.08,
    altitude(p.x, p.z - 0.04) - altitude(p.x, p.z + 0.04),
  ).normalize()
}

function strikePoint(surfaces: AbstractMesh[], aim: V, contact: V, travel: number) {
  if (Math.abs(contact.y - altitude(contact.x, contact.z)) < 0.001)
    return { position: contact, normal: floorNormal(contact), receiver: null }
  // The collision hull sets range. Read the nearby trim only when placing a mark.
  const approach = Math.min(1.7, travel)
  const ray = new Ray(contact.subtract(aim.scale(approach)), aim, approach + 0.66)
  let hit: PickingInfo | undefined
  for (const mesh of surfaces) {
    const box = mesh.getBoundingInfo().boundingBox
    if (
      !BoundingBox.IntersectsSphere(box.minimumWorld, box.maximumWorld, contact, approach + 0.66) ||
      !mesh.isEnabled()
    )
      continue
    const pick = ray.intersectsMesh(mesh)
    if (!pick.hit || (hit && hit.distance <= pick.distance)) continue
    hit = pick
  }
  if (!hit?.pickedPoint) return
  const normal = hit.getNormal(true, false)
  if (!normal) return
  if (V.Dot(normal, aim) > 0) normal.scaleInPlace(-1)
  return { position: hit.pickedPoint, normal, receiver: hit.pickedMesh }
}

export function bulletDents(scene: Scene) {
  const surfaces = scene.meshes.filter(
    (m) => m.name.startsWith('Breakable ') || m.name.startsWith('Festival '),
  )
  if (!surfaces.length) return
  const mesh = crater(scene)
  const matrices = new Float32Array(limit * 16)
  mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
  const receivers: (AbstractMesh | null)[] = []
  const facing = V.Forward(false)
  const rotation = new Quaternion(),
    twist = new Quaternion(),
    transform = new Matrix()
  let serial = 0,
    dirty = false
  function press(point: V, normal: V, receiver: AbstractMesh | null, width: number) {
    if (receivers.length === limit) {
      receivers.shift()
      matrices.copyWithin(0, 16)
    }
    Quaternion.FromUnitVectorsToRef(facing, normal, rotation)
    Quaternion.RotationAxisToRef(facing, ++serial * 2.4, twist)
    rotation.multiplyInPlace(twist)
    Matrix.ComposeToRef(
      new V(width, width, width),
      rotation,
      point.add(normal.scale(0.0025)),
      transform,
    )
    transform.copyToArray(matrices, receivers.length * 16)
    receivers.push(receiver)
    dirty = true
  }
  function pellets(center: V, normal: V, receiver: AbstractMesh | null, travel: number) {
    const u = V.Cross(normal, Math.abs(normal.y) > 0.93 ? facing : V.Up()).normalize()
    const v = V.Cross(normal, u)
    const spread = Math.min(0.57, 0.118 + 0.039 * travel)
    const spin = serial * 2.4
    for (let i = 0; i < 6; i++) {
      const angle = spin + 2.4 * i
      const range = spread * (0.43 + 0.114 * i)
      const point = center
        .add(u.scale(Math.cos(angle) * range))
        .add(v.scale(Math.sin(angle) * range))
      if (receiver) {
        const feeler = new Ray(point.add(normal.scale(0.06)), normal.negate(), 0.12)
        const face = feeler.intersectsMesh(receiver)
        if (!face.hit || Math.abs(face.distance - 0.06) > 0.002) continue
      } else if (Math.abs(altitude(point.x, point.z) - point.y) > 0.002) continue
      press(point, normal, receiver, 0.041 + 0.009 * (i % 3))
    }
  }
  function strike(g: Game, p: Point, height: number, gun: 'jaw' | 'shotgun' | 'bash') {
    const contact = new V(p.x, height, p.z)
    const aim = contact.subtract(new V(g.player.x, g.y, g.player.z))
    const travel = aim.length()
    if (!travel) return
    aim.normalize()
    const hit = strikePoint(surfaces, aim, contact, travel)
    if (!hit) return
    const { position, normal, receiver } = hit
    const incidence = -V.Dot(aim, normal)
    if (gun !== 'bash' && incidence > 0.18) {
      press(position, normal, receiver, gun === 'jaw' ? 0.106 : 0.076)
      if (gun === 'shotgun') pellets(position, normal, receiver, travel)
    }
    const bounce = aim.add(normal.scale(2 * incidence))
    return { position: position.add(normal.scale(0.035)), bounce }
  }
  function sync() {
    for (let i = receivers.length - 1; i >= 0; i--) {
      if (receivers[i]?.isEnabled() !== false) continue
      receivers.splice(i, 1)
      matrices.copyWithin(16 * i, 16 * (i + 1), 16 * (receivers.length + 1))
      dirty = true
    }
    if (!dirty) return
    dirty = false
    mesh.isVisible = receivers.length > 0
    mesh.thinInstanceCount = receivers.length
    if (receivers.length) mesh.thinInstanceBufferUpdated('matrix')
  }
  function reset() {
    receivers.length = serial = 0
    dirty = true
    sync()
  }
  return { strike, sync, reset }
}
