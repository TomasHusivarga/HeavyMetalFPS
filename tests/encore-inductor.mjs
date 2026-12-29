import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { inductor } from '../scripts/model-review/house/inductor.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, TransformNode } = game('@babylonjs/core')

for (const weapon of ['jaw', 'shotgun']) {
  test(`Fork Shot follows the ${weapon} barrel and clears on restart`, (t) => {
    const engine = new NullEngine()
    t.after(() => engine.dispose())
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const barrel = new TransformNode('barrel', scene)
    const materials = scene.materials.length
    const finishes = []
    const fork = inductor(barrel, weapon, (material, metal) => {
      if (metal) finishes.push(material)
      return material
    })
    fork(false)
    assert.equal(scene.meshes.length, 0)
    assert.equal(scene.materials.length, materials)

    fork(true)
    const parts = barrel.getChildMeshes()
    assert.equal(parts.length, 2)
    assert.equal(finishes.length, 1, 'same metal finish as the equipped gun')
    const winding = parts.find((part) => part.material === finishes[0])
    assert.ok(winding)
    const tile = Math.max(...winding.getVerticesData('uv'))
    assert.ok(tile >= 1 && tile < 5, 'grain resolves at first-person scale')
    const bounds = barrel.getHierarchyBoundingVectors()
    assert.ok(bounds.max.x < -0.02, 'clear of the sight line')
    if (weapon === 'jaw') assert.ok(bounds.max.z < -0.19, 'ahead of the open drum')
    else {
      assert.ok(bounds.min.y > 0.07, 'above the support thumb')
      assert.ok(bounds.max.z < -0.09, 'ahead of shell ejection')
    }
    barrel.rotation.x = 0.78
    for (const part of parts) {
      assert.equal(part.isPickable, false)
      assert.equal(part.renderingGroupId, 2)
      assert.ok(part.computeWorldMatrix(true).getTranslation().y > part.position.y)
    }
    barrel.setEnabled(false)
    assert.ok(parts.every((part) => !part.isEnabled()))
    barrel.setEnabled(true)
    fork(false)
    assert.ok(parts.every((part) => !part.isEnabled()))
    fork(true)
    assert.ok(parts.every((part) => part.isEnabled()))
    assert.equal(scene.meshes.length, parts.length)
    assert.equal(finishes.length, 1)
  })
}
