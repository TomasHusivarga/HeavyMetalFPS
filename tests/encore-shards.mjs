import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `export { NullEngine, Scene, Matrix } from '@babylonjs/core'
      export { shardMeshes, studMesh } from './survival/shards'`,
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
  minify: true,
})
const mod = {}
new Function('module', 'exports', program.outputFiles[0].text)(mod, {})
const { NullEngine, Scene, Matrix, shardMeshes, studMesh } = mod.exports

test('armor spins inside its local radius and the Stud Driver pins along positive Z', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const parts = shardMeshes(scene)
  const stud = studMesh(scene)
  assert.deepEqual(Object.keys(parts).sort(), ['joint', 'plate', 'shell', 'tooth'])
  assert.equal(scene.meshes.length, 5)
  for (const mesh of [...Object.values(parts), stud]) {
    assert.equal(mesh.subMeshes.length, 1)
    assert.ok(!mesh.material.needAlphaBlendingForMesh(mesh))
    assert.equal(mesh.material.getActiveTextures().length, 0)
    assert.equal(mesh.isPickable, false)
    assert.ok(mesh.getTotalIndices() / 3 <= 240, mesh.name)
    const colors = mesh.getVerticesData('color')
    const tints = new Set()
    for (let i = 0; i < colors.length; i += 4) {
      assert.equal(colors[i + 3], 1)
      tints.add(colors.slice(i, i + 3).join())
    }
    assert.ok(tints.size >= 5)
    const p = mesh.getVerticesData('position')
    const bounds = mesh.getBoundingInfo().boundingBox
    if (mesh === stud) {
      assert.equal(bounds.minimum.z, 0)
      assert.equal(bounds.maximum.z, 1)
      const radius = (low, high) => {
        let r = 0
        for (let i = 0; i < p.length; i += 3)
          if (p[i + 2] >= low && p[i + 2] <= high) r = Math.max(r, Math.hypot(p[i], p[i + 1]))
        return r
      }
      assert.ok(radius(0, 0) > 0.08)
      assert.ok(Math.abs(radius(0.2, 0.9) - 0.04) < 0.006)
      assert.ok(radius(1, 1) < 0.005)
    } else {
      assert.ok(bounds.center.length() < 1e-5, mesh.name)
      let radius = 0
      for (let i = 0; i < p.length; i += 3)
        radius = Math.max(radius, Math.hypot(p[i], p[i + 1], p[i + 2]))
      assert.ok(Math.abs(radius - 0.5) < 1e-5, mesh.name)
    }
    const batch = new Float32Array(32)
    Matrix.Identity().copyToArray(batch)
    Matrix.Translation(2, 1, 3).copyToArray(batch, 16)
    mesh.thinInstanceSetBuffer('matrix', batch, 16, false)
    assert.equal(mesh.thinInstanceCount, 2)
    t.diagnostic(`${mesh.name}: ${mesh.getTotalIndices() / 3} triangles`)
  }
})
