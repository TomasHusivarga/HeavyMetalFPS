import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { articulation } from '../scripts/model-review/survival/articulation.ts'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { hammerGear } from '../scripts/model-review/survival/hammer-gear.ts'
import { altitude } from '../scripts/model-review/survival/land.ts'
import { enemySlot } from '../scripts/model-review/survival/roster.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial, TransformNode, Vector3, LoadAssetContainerAsync } =
  game('@babylonjs/core')
game('@babylonjs/loaders/glTF/2.0/index.js')
game('@babylonjs/loaders/glTF/glTFFileLoader.js')
const file = new URL('../outputs/arsenal/snare/stage.glb', import.meta.url)

function bounds(meshes, pose) {
  const min = new Vector3(Infinity, Infinity, Infinity),
    max = min.negate(),
    point = new Vector3()
  for (const mesh of meshes) {
    const data = mesh.getVerticesData('position')
    for (let i = 0; i < data.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(data[i], data[i + 1], data[i + 2], pose, point)
      min.minimizeInPlace(point)
      max.maximizeInPlace(point)
    }
  }
  return { min, max }
}

test('Drop Hammer lifts both drivers, plants on release and folds with the Snare', {
  skip: !existsSync(file) && 'Stage GLB absent',
}, async (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const root = new TransformNode('Mount snare', scene)
  const asset = await LoadAssetContainerAsync(new Uint8Array(readFileSync(file)), scene, {
    pluginExtension: '.glb',
  })
  asset.meshes[0].parent = root
  const { min, max } = root.getHierarchyBoundingVectors()
  const pose = articulation(root, 'snare', max.y - min.y)
  const pelvis = root.getDescendants().find((node) => node.name === 'Pelvis')
  const shop = ironworks(scene)
  const metal = new StandardMaterial('metal', scene)
  const hot = new StandardMaterial('hot', scene)
  const batches = []
  const draw = hammerGear(shop, metal, hot, (name, capacity) => {
    const meshes = shop.finish(name)
    const poses = []
    batches.push({ meshes, capacity, poses })
    return (world) => poses.push(world.clone())
  })(root)
  const [frame, ram] = batches
  const calls = batches.flatMap((b) => b.meshes).length
  let triangles = 0
  for (const { meshes, capacity } of batches) {
    assert.deepEqual(new Set(meshes.map((m) => m.material)), new Set([metal, hot]))
    for (const mesh of meshes) triangles += (mesh.getTotalIndices() / 3) * capacity
  }
  assert.ok(calls <= 6 && triangles <= 9500, JSON.stringify({ calls, triangles }))
  const f = enemySlot({ x: -101, z: -94 }, 3, 'snare')
  Object.assign(f, { attack: 'smash', wind: 1.05, angle: 0.41 })
  const sleeve = frame.meshes.find((m) => m.material === hot).getVerticesData('position')
  function sample(charge, recovery = 0) {
    for (const b of batches) b.poses.length = 0
    Object.assign(f, { charge, recovery, age: 2 + f.wind - charge })
    pose(f)
    root.markAsDirty()
    draw(f)
    for (const b of batches) assert.equal(b.poses.length, b.capacity)
    assert.deepEqual(frame.poses[0].m, pelvis.computeWorldMatrix(true).m)
    assert.equal(ram.poses.length, 2)
    const inverse = frame.poses[0].clone().invert()
    return ram.poses.map((m, j) => {
      const local = m.multiply(inverse)
      const axis = local.getTranslation()
      assert.ok(axis.x * (j ? 1 : -1) > 1 && axis.z < -0.3)
      const guide = new Vector3()
      let count = 0
      for (let i = 0; i < sleeve.length; i += 3) {
        if (sleeve[i] * Math.sign(axis.x) < 0.8) continue
        guide.addInPlaceFromFloats(sleeve[i], sleeve[i + 1], sleeve[i + 2])
        count++
      }
      guide.scaleInPlace(1 / count)
      assert.ok(Math.hypot(axis.x - guide.x, axis.z - guide.z) < 0.025, 'off-axis piston')
      const rails = bounds(ram.meshes, local)
      assert.ok(rails.min.y < 0.2 && rails.max.y > 1.3, 'ram left the guide')
      const foot = bounds(ram.meshes, m)
      const center = m.getTranslation()
      return foot.min.y - altitude(center.x, center.z)
    })
  }
  const idle = sample(0)
  const loaded = sample(0.3)
  const descent = sample(0.07)
  const strike = sample(0, 1.55)
  const release = sample(0, 0.5)
  for (const j of [0, 1]) {
    assert.ok(idle[j] > 0.4 && loaded[j] > idle[j] + 0.55)
    assert.ok(descent[j] < loaded[j] && descent[j] > 0.12)
    assert.ok(Math.abs(strike[j]) < 0.001)
    assert.ok(Math.abs(release[j] - idle[j]) < 0.001)
  }
  t.diagnostic(JSON.stringify({ calls, triangles, idle, loaded, descent, strike }))
  Object.assign(f, { x: 54, angle: Math.PI })
  for (const height of sample(0, 1.55)) assert.ok(Math.abs(height) < 0.001)
  f.hp = 0
  for (const fall of [0, 0.33, 0.66, 0.91]) {
    f.fall = fall
    sample(0.3)
  }
  Object.assign(f, { hp: 100, fall: 0, x: -101, angle: 0.41 })
  assert.deepEqual(sample(0), idle)
})
