import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { crags } from '../scripts/model-review/survival/geology.ts'
import { stream } from '../scripts/model-review/survival/land.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Ray, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')

test('stone skirts close the flanks of solid cover on all four approaches', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const s = { rock: new StandardMaterial('rock', scene), pale: new StandardMaterial('ice', scene) }
  const k = ironworks(scene)
  const roll = stream(5357)
  for (const b of solids.filter((o) => o.kind === 'outcrop')) {
    const [w, d] = b.face && b.face % 2 === 0 ? [b.d, b.w] : [b.w, b.d]
    k.at(b.x, b.y, b.z, b.face ? ((1 - b.face) * Math.PI) / 2 : 0)
    crags({ k, s, w, d, h: b.h, zone: b.zone, roll })
    const [mesh] = k.finish('stone')
    assert.ok(mesh.getTotalIndices() / 3 <= (b.zone === 2 || b.zone === 4 ? 602 : 430))
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      for (const offset of [-0.32, 0, 0.32]) {
        const depth = x ? b.w : b.d
        const origin = new Vector3(
          b.x + b.w * (x + z * offset),
          b.y + b.h * 0.28,
          b.z + b.d * (z + x * offset),
        )
        const ray = new Ray(origin, new Vector3(-x, 0, -z))
        const hit = ray.intersectsMesh(mesh)
        assert.ok(
          hit.hit && hit.distance < depth * 0.7,
          `Exposed solid at ${b.x},${b.z} facing ${x},${z} offset ${offset}`,
        )
      }
    }
    mesh.dispose()
  }
})
