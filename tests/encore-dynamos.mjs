import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { engine } from '../scripts/model-review/survival/dynamos.ts'
import { districts } from '../scripts/model-review/survival/land.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial, Ray, Vector3 } = game('@babylonjs/core')

function checkBacking(meshes, b, label) {
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const depth = dx ? b.w : b.d
    const span = dx ? b.d : b.w
    for (const offset of [-0.38, 0, 0.38]) {
      for (const height of [0.3, b.h / 2, b.h - 0.15]) {
        const origin = new Vector3(
          b.x + dx * (depth / 2 + 1) + dz * span * offset,
          b.y + height,
          b.z + dz * (depth / 2 + 1) + dx * span * offset,
        )
        const ray = new Ray(origin, new Vector3(-dx, 0, -dz), 1.1)
        assert.ok(
          meshes.some((mesh) => mesh.intersects(ray).hit),
          label,
        )
      }
    }
  }
}

test('generator and furnace steel stays inside cover and backs the Stud Driver on every side', (t) => {
  const renderer = new NullEngine()
  t.after(() => renderer.dispose())
  const scene = new Scene(renderer)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const s = Object.fromEntries(
    ['chain', 'steel', 'cargo', 'lamp', 'bronze', 'coal'].map((m) => [
      m,
      new StandardMaterial(m, scene),
    ]),
  )
  let triangles = 0
  let budget = 0
  const machines = solids.filter((b) => b.kind === 'generator' || b.kind === 'furnace')
  assert.ok(machines.length)
  for (const b of machines) {
    const hot = b.kind === 'furnace'
    const label = `${b.kind} at ${b.x},${b.z}`
    const [w, d] = b.face && b.face % 2 === 0 ? [b.d, b.w] : [b.w, b.d]
    k.at(b.x, b.y, b.z, b.face ? -(b.face - 1) * Math.PI * 0.5 : 0)
    engine({ k, s, w, d, h: b.h, zone: b.zone, accent: districts[b.zone].accent }, hot)
    const meshes = k.finish(label)
    const bounds = scene.getWorldExtends()
    for (const mesh of meshes) {
      triangles += mesh.getTotalIndices() / 3
    }
    budget += hot ? 632 : 536
    assert.ok(
      bounds.min.equalsWithEpsilon(new Vector3(b.x - b.w / 2, b.y, b.z - b.d / 2), 0.0001),
      label,
    )
    assert.ok(
      bounds.max.equalsWithEpsilon(new Vector3(b.x + b.w / 2, b.y + b.h, b.z + b.d / 2), 0.0001),
      label,
    )
    checkBacking(meshes, b, label)
    for (const mesh of meshes) mesh.dispose()
  }
  t.diagnostic(`${machines.length} machines, ${triangles} triangles (previously ${budget})`)
  assert.ok(triangles <= budget)
})
