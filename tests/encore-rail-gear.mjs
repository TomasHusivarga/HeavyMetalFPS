import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { articulation } from '../scripts/model-review/survival/articulation.ts'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { railGear } from '../scripts/model-review/survival/rail-gear.ts'
import { enemySlot, levelY } from '../scripts/model-review/survival/roster.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const {
  LoadAssetContainerAsync,
  NullEngine,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3: V,
} = game('@babylonjs/core')
game('@babylonjs/loaders/glTF/2.0/index.js')
game('@babylonjs/loaders/glTF/glTFFileLoader.js')

function fixture(t) {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const shop = ironworks(scene)
  const metal = new StandardMaterial('metal', scene)
  const hot = new StandardMaterial('hot', scene)
  const groups = []
  function batch(label, capacity) {
    const poses = []
    const meshes = shop.finish(label)
    groups.push({ meshes, poses, capacity })
    return (matrix) => {
      assert.ok(poses.length < capacity)
      poses.push(matrix.clone())
    }
  }
  const mount = railGear(shop, metal, hot, batch)
  const root = new TransformNode('Mount', scene)
  const f = enemySlot({ x: 118.8, z: 128 }, 3, 'reliquary')
  Object.assign(f, { attack: 'split', wind: 1.2, age: 2.45 })
  return { root, f, groups, mount }
}

test('Split Rail fits the draw budget including both active discharges', (t) => {
  const { groups } = fixture(t)
  const draws = groups.flatMap(({ meshes }) => meshes).length
  const triangles = groups.reduce(
    (n, { meshes, capacity }) =>
      n + meshes.reduce((sum, mesh) => sum + (capacity * mesh.getTotalIndices()) / 3, 0),
    0,
  )
  t.diagnostic(`${draws} draws, ${triangles} submitted triangles`)
  assert.ok(draws <= 6 && triangles <= 9500)
})

const file = new URL('../outputs/arsenal/reliquary/stage.glb', import.meta.url)
test('Airborne Warden levels both coils, holds the lanes, kicks back and resets', {
  skip: !existsSync(file) && 'Warden stage GLB absent',
}, async (t) => {
  const { root, f, groups, mount } = fixture(t)
  const asset = await LoadAssetContainerAsync(new Uint8Array(readFileSync(file)), root.getScene(), {
    pluginExtension: '.glb',
  })
  asset.meshes[0].parent = root
  const { min, max } = root.getHierarchyBoundingVectors()
  const pose = articulation(root, 'reliquary', max.y - min.y)
  const draw = mount(root)
  const [, left, right, sparks] = groups
  function sample(charge, recovery = 0) {
    for (const { poses } of groups) poses.length = 0
    Object.assign(f, { charge, recovery })
    pose(f)
    draw(f)
    return [left, right].map(({ poses }) => V.TransformCoordinates(new V(0, 0, 1.45), poses[0]))
  }
  for (const angle of [0, 1.37, -2.2, Math.PI]) {
    f.angle = angle
    const idle = sample(0)
    assert.equal(sparks.poses.length, 0)
    const half = sample(0.78)
    assert.ok(V.Distance(...idle) < V.Distance(...half) && V.Distance(...half) < 3.7)
    for (const charge of [0.31, 0.02, 0]) {
      f.age += 0.13
      const tips = sample(charge, charge ? 0 : 2.1)
      assert.equal(sparks.poses.length, 2)
      for (const [j, x] of [-1.85, 1.85].entries()) {
        const expected = new V(
          f.x + x * Math.cos(angle) + 1.45 * Math.sin(angle),
          levelY(f),
          f.z - x * Math.sin(angle) + 1.45 * Math.cos(angle),
        )
        assert.ok(V.Distance(tips[j], expected) < 0.00005)
        assert.ok(V.Distance(sparks.poses[j].getTranslation(), expected) < 0.00005)
      }
    }
    const fire = sample(0, 2.1)
    const recoil = sample(0, 2.025)
    for (let j = 0; j < 2; j++) {
      const forward = new V(Math.sin(angle), 0, Math.cos(angle))
      assert.ok(V.Dot(fire[j].subtract(recoil[j]), forward) > 0.2)
    }
    assert.deepEqual(sample(0, 1.3), sample(0))
    for (const cancelled of [{ attack: 'spit' }, { hp: 0 }, { fall: 0.4 }]) {
      Object.assign(f, { attack: 'split', hp: 100, fall: 0 }, cancelled)
      assert.ok(V.Distance(...sample(0.02)) < 2.6)
      assert.equal(sparks.poses.length, 0)
    }
    f.fall = 0
  }
})
