import { Matrix, type Mesh, Quaternion, type Scene, Vector3 } from '@babylonjs/core'
import type { Game } from '../house/rules'
import { cast, pool } from './roster'
import { shardMeshes, studMesh } from './shards'
import { type Shard, shardLifetime, shardLimit } from './shrapnel'

function batch(mesh: Mesh, count: number) {
  const transforms = new Float32Array(count * 16)
  mesh.alwaysSelectAsActiveMesh = true
  mesh.doNotSyncBoundingInfo = true
  mesh.thinInstanceSetBuffer('matrix', transforms, 16, false)
  mesh.setEnabled(false)
  let used = 0
  return {
    add(transform: Matrix) {
      transform.copyToArray(transforms, used++ * 16)
    },
    sync() {
      if (mesh.isEnabled() !== !!used) mesh.setEnabled(!!used)
      if (!used) return
      mesh.thinInstanceCount = used
      mesh.thinInstanceBufferUpdated('matrix')
      used = 0
    },
  }
}

export function wreckage(scene: Scene) {
  const parts = shardMeshes(scene)
  const batches = [parts.shell, parts.plate, parts.joint, parts.tooth].map((mesh) => {
    mesh.bakeTransformIntoVertices(Matrix.RotationX(-Math.PI / 2))
    return { base: -mesh.getBoundingInfo().boundingBox.minimum.y, ...batch(mesh, shardLimit) }
  })
  const [shell, plate, joint, tooth] = batches
  const armor = { shell, plate, joint, tooth }
  const studs = batch(studMesh(scene), pool.length)
  const matrix = new Matrix(),
    size = new Vector3(),
    position = new Vector3(),
    turn = new Quaternion()
  function show(p: Shard) {
    const group = armor[p.shape]
    const scale = p.scale * Math.min(1, (shardLifetime - p.age) / 0.42)
    size.setAll(scale)
    Quaternion.RotationYawPitchRollToRef(p.yaw, p.pitch, p.roll, turn)
    const seat = p.settled ? scale * group.base - 0.15 * p.scale : 0
    position.set(p.x, p.y + seat, p.z)
    Matrix.ComposeToRef(size, turn, position, matrix)
    group.add(matrix)
  }
  return (g: Game, preview: boolean) => {
    if (!preview && g.run) {
      for (const p of g.run.shards) show(p)
      for (const f of g.foes) {
        const pin = f.pin
        if (!f.live || !pin || f.fall >= 1) continue
        const reach = cast[f.kind].r + (f.kind === 'razor' ? 0.54 : 0.25)
        const length = Math.hypot(pin.x - pin.body.x, pin.z - pin.body.z) + reach
        const { dx, dz, slope } = pin
        const toWall = Math.hypot(pin.x - f.x, pin.z - f.z) + reach
        position.set(f.x - reach * dx, pin.y - toWall * slope, f.z - reach * dz)
        size.set(1, 1, length * Math.hypot(1, slope))
        Quaternion.RotationYawPitchRollToRef(Math.atan2(dx, dz), -Math.atan(slope), 0, turn)
        Matrix.ComposeToRef(size, turn, position, matrix)
        studs.add(matrix)
      }
    }
    for (const part of batches) part.sync()
    studs.sync()
  }
}
