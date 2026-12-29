import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { impacts } from '../scripts/model-review/house/impact.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, Vector3 } = game('@babylonjs/core')

test('Airborne blood broadens at the leading end and contracts after bouncing', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const fx = impacts(scene)
  t.mock.method(Math, 'random', () => 0.5)
  fx.emit(newGame(), 'blood', { x: 0, z: 13, dx: 1, dz: 0, side: 0, slope: 0 }, 1)
  fx.update(0, 0)
  const [mesh] = scene.meshes.filter((m) => m.isVisible && m.name === 'shard')
  assert.equal(mesh.thinInstanceCount, 16)
  assert.ok(mesh.getTotalIndices() / 3 <= 64)
  const vertices = mesh.getVerticesData('position')
  let head = 0
  let tail = 0
  for (let i = 0; i < vertices.length; i += 3) {
    const { x, y, z } = Vector3.FromArray(vertices, i)
    if (z > 0) head = Math.max(head, Math.hypot(x, y))
    if (z < -0.25) tail = Math.max(tail, Math.hypot(x, y))
  }
  assert.ok(tail > 0 && head > tail * 2, 'The wake should narrow behind the flying drop')
  const poses = () => {
    const data = mesh._thinInstanceDataStorage.matrixData
    return Array.from({ length: mesh.thinInstanceCount }, (_, i) =>
      Vector3.FromArray(data, i * 16 + 8),
    )
  }
  const initial = poses()
  assert.ok(initial[0].x < 0 && initial[1].x > 0)
  assert.ok(Math.max(...initial.map((p) => p.length())) > 1.5 * initial[0].length())
  for (let i = 0; i < 36; i++) fx.update(1 / 60, 0)
  assert.equal(mesh.thinInstanceCount, 10)
  assert.ok(poses()[0].length() < initial[1].length() * 0.7)
  assert.ok(scene.meshes.some((m) => m.isVisible && m.name === 'spatter'))
  fx.reset()
  assert.equal(mesh.thinInstanceCount, 0)
})
