import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { horizon } from '../scripts/model-review/survival/horizon.ts'
import { extent } from '../scripts/model-review/survival/land.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Ray, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')

test('Survival skyline encloses the field without entering play or exceeding its original budget', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const finishes = Object.fromEntries(
    ['rock', 'pale', 'steel', 'lamp'].map((name) => [name, new StandardMaterial(name, scene)]),
  )
  horizon(k, finishes)
  k.finish('Horizon')
  const { meshes } = scene
  assert.ok(meshes.length <= 35)
  assert.ok(meshes.reduce((sum, mesh) => sum + mesh.getTotalIndices() / 3, 0) <= 18168)
  for (const mesh of meshes) {
    assert.ok(!mesh.isPickable)
    const p = mesh.getVerticesData('position')
    for (let i = 0; i < p.length; i += 3)
      assert.ok(Math.max(Math.abs(p[i]), Math.abs(p[i + 2])) > extent, mesh.name)
  }

  const ridges = meshes.filter((m) => m.material === finishes.rock || m.material === finishes.pale)
  const edge = extent - 3
  for (const x of [-edge, 0, edge]) {
    for (const z of [-edge, 0, edge]) {
      const origin = new Vector3(x, 0, z)
      for (let degrees = 0; degrees < 360; degrees++) {
        const yaw = (degrees * Math.PI) / 180
        const ray = new Ray(origin, new Vector3(Math.sin(yaw), 0, Math.cos(yaw)))
        assert.ok(
          ridges.some((m) => ray.intersectsMesh(m, true).hit),
          `Gap from (${x}, ${z}) at ${degrees} degrees`,
        )
      }
    }
  }
})
