import { Matrix, type Mesh, Quaternion, type Scene, Vector3 } from '@babylonjs/core'
import type { Point } from '../house/map'
import type { Game } from '../house/rules'
import { cast, type Pin, pool } from './roster'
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
  const studs = batch(studMesh(scene), 2 * pool.length)
  const embedded = new Map<Pin, { reach: number; until: number }>()
  let owner: Game | undefined,
    loop = 0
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
  function spike(pin: Pin, at: Point, reach: number, retract = 0) {
    const { dx, dz, slope } = pin
    const length = Math.hypot(pin.x - pin.body.x, pin.z - pin.body.z) + reach + pin.depth
    const tail = reach - length * retract
    const toWall = Math.hypot(pin.x - at.x, pin.z - at.z) + tail
    position.set(at.x - tail * dx, pin.y - toWall * slope, at.z - tail * dz)
    size.set(1, 1, (1 - retract) * length * Math.hypot(1, slope))
    Quaternion.RotationYawPitchRollToRef(Math.atan2(dx, dz), -Math.atan(slope), 0, turn)
    Matrix.ComposeToRef(size, turn, position, matrix)
    studs.add(matrix)
  }
  function flying(g: Game) {
    for (const f of g.foes) {
      const pin = f.pin
      if (!f.live || !pin || f.fall >= 1 || embedded.has(pin)) continue
      const reach = cast[f.kind].r + (f.kind === 'razor' ? 0.54 : 0.25)
      if (pin.age >= pin.duration && embedded.size < pool.length)
        embedded.set(pin, { reach, until: g.time - pin.age + 5.5 })
      else spike(pin, f, reach)
    }
  }
  function spikes(g: Game) {
    const run = g.run
    if (!run) return
    if (owner !== g || loop !== run.loops) {
      embedded.clear()
      owner = g
      loop = run.loops
    }
    flying(g)
    for (const [pin, bolt] of embedded) {
      const remaining = bolt.until - g.time
      if (remaining <= 0 || !run.field.solid(pin.wall)) embedded.delete(pin)
      else spike(pin, pin.body, bolt.reach, Math.max(0, 1 - remaining / 0.4))
    }
  }
  return (g: Game, preview: boolean) => {
    if (!preview && g.run) {
      for (const p of g.run.shards) show(p)
      spikes(g)
    }
    for (const part of batches) part.sync()
    studs.sync()
  }
}
