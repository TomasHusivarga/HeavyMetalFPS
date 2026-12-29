import { Matrix, Quaternion, type Scene, Vector3 } from '@babylonjs/core'
import { contactMesh, contactPose } from '../house/ground-shade'
import { cast, pool } from './roster'

export function shadowBatch(scene: Scene) {
  const capacity = pool.length - cast.razor.count
  const mesh = contactMesh(scene, 1, 1)
  const matrices = new Float32Array(16 * capacity)
  const colors = new Float32Array(4 * capacity).fill(1)
  mesh.alwaysSelectAsActiveMesh = true
  mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
  mesh.thinInstanceSetBuffer('color', colors, 4, false)
  const scale = new Vector3(),
    position = new Vector3(),
    orientation = new Quaternion(),
    matrix = new Matrix()
  const place = contactPose(position, orientation)
  let used = 0
  function add(x: number, y: number, z: number, angle: number, diameter: number, weight: number) {
    place(x, y, z, angle)
    scale.set(diameter * 1.7, 1, diameter * 1.22)
    Matrix.ComposeToRef(scale, orientation, position, matrix)
    matrix.copyToArray(matrices, used * 16)
    colors[used * 4 + 3] = weight
    used++
  }
  function sync() {
    mesh.isVisible = used > 0
    mesh.thinInstanceCount = used
    if (!used) return
    mesh.thinInstanceBufferUpdated('matrix')
    mesh.thinInstanceBufferUpdated('color')
    used = 0
  }
  return { add, sync }
}
