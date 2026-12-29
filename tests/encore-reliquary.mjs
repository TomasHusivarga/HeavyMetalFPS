import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { reliquary } from '../scripts/model-review/survival/reliquary.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Ray, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')

test('Orchard relief stays backed by solid cover on every approach', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const finishes = Object.fromEntries(
    ['rock', 'chain', 'steel', 'bronze', 'pale'].map((m) => [m, new StandardMaterial(m, scene)]),
  )
  const k = ironworks(scene)
  const piers = solids.filter((b) => b.zone === 4 && b.kind === 'pier' && b.w > 2)
  assert.ok(piers.length > 0)
  for (const b of piers) {
    k.at(b.x, b.y, b.z)
    reliquary(k, finishes, b)
    const meshes = k.finish('reliquary')
    assert.ok(meshes.reduce((n, m) => n + m.getTotalIndices() / 3, 0) <= 850)
    for (const m of meshes) {
      const { minimum, maximum } = m.getBoundingInfo().boundingBox
      assert.ok(minimum.y >= b.y - 0.001 && maximum.y <= b.y + b.h + 0.001)
      for (const p of [minimum, maximum]) {
        assert.ok(Math.abs(p.x - b.x) <= b.w / 2 + 0.031)
        assert.ok(Math.abs(p.z - b.z) <= b.d / 2 + 0.031)
      }
    }
    checkFaces(b, meshes)
    for (const m of meshes) m.dispose()
  }
})

function checkFaces(b, meshes) {
  for (const [x, z] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ]) {
    const seen = new Set()
    for (const offset of [-0.49, -0.31, -0.17, 0, 0.17, 0.31, 0.49]) {
      for (const y of [0.02, 0.39, 0.5, 0.72, 0.98]) {
        const origin = new Vector3(
          b.x + b.w * (x + z * offset),
          b.y + b.h * y,
          b.z + b.d * (z + x * offset),
        )
        const ray = new Ray(origin, new Vector3(-x, 0, -z))
        const [hit] = ray.intersectsMeshes(meshes)
        assert.ok(hit && hit.distance <= (x ? b.w : b.d) / 2 + 0.43, `Gap at ${origin}`)
        seen.add(hit.pickedMesh.material.name)
      }
    }
    assert.ok(seen.has('pale') && seen.has('chain'), `Relief obscured at ${b.x},${b.z}`)
  }
}
