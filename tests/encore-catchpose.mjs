import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { articulation } from '../scripts/model-review/survival/articulation.ts'
import { cast, enemySlot } from '../scripts/model-review/survival/roster.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const {
  NullEngine,
  Scene,
  TransformNode,
  Vector3: V,
  LoadAssetContainerAsync,
} = game('@babylonjs/core')
game('@babylonjs/loaders/glTF/2.0/index.js')
game('@babylonjs/loaders/glTF/glTFFileLoader.js')

function mount(t) {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  return new TransformNode('Mount', scene)
}

test('Opposite stud strikes kick the shared wing in opposite directions', (t) => {
  const root = mount(t)
  for (const name of ['Blind skull', 'Hooked spine', 'Sickle L', 'Sickle R'])
    new TransformNode(name, root.getScene()).parent = root
  const pose = articulation(root, 'razorwire', cast.razorwire.h)
  const f = enemySlot({ x: 0, z: 0 }, 3, 'razorwire')
  for (const dx of [-1, 1]) {
    f.pin = { dx, dz: 0, age: 0.06, duration: 0.12, height: 2 }
    pose(f)
    assert.ok(V.TransformNormal(V.Up(), root.computeWorldMatrix(true)).x * dx > 0.12)
  }
})

function minimumY(meshes) {
  let low = Infinity
  for (const mesh of meshes) {
    const positions = mesh.getVerticesData('position')
    if (!positions) continue
    const m = mesh.computeWorldMatrix(true).m
    for (let i = 0; i < positions.length; i += 3)
      low = Math.min(
        low,
        positions[i] * m[1] + positions[i + 1] * m[5] + positions[i + 2] * m[9] + m[13],
      )
  }
  return low
}

for (const kind of ['snare', 'razorwire']) {
  const file = new URL(`../outputs/arsenal/${kind}/stage.glb`, import.meta.url)
  test(`${kind} hangs at the stud, settles above ground and releases the shared rig`, {
    skip: !existsSync(file) && 'Stage GLB absent',
  }, async (t) => {
    const root = mount(t)
    const asset = await LoadAssetContainerAsync(
      new Uint8Array(readFileSync(file)),
      root.getScene(),
      {
        pluginExtension: '.glb',
      },
    )
    asset.meshes[0].parent = root
    const { min, max } = root.getHierarchyBoundingVectors()
    const height = max.y - min.y
    const pose = articulation(root, kind, height)
    const f = enemySlot({ x: 4, z: 8 }, 3, kind)
    const sample = () => {
      pose(f)
      return asset.meshes.map((m) => Array.from(m.computeWorldMatrix(true).m))
    }
    const live = sample()
    const snare = kind === 'snare'
    const center = new V(0, snare ? height / 2 : 0, 0)
    const tip = root.getDescendants().find((n) => n.name === (snare ? 'Reaping hook' : 'Sickle L'))
    const minimum = snare ? 1.25 : 0.66
    f.pin = { dx: 0, dz: -1, age: 0, duration: 0.12, height: cast[kind].y }
    for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      f.angle = angle
      const angles = []
      for (const age of [0.06, 0.12, 0.22, 0.4, 0.7, 1.15, 1.29]) {
        f.pin.age = age
        f.pin.height = age < 0.12 ? cast[kind].y : minimum
        f.fall = age / 1.3
        pose(f)
        const actual = V.TransformCoordinates(center, root.computeWorldMatrix(true))
        assert.ok(actual.equalsWithEpsilon(new V(f.x, f.pin.height, f.z), 1e-5), actual.toString())
        assert.ok(Math.abs(root.scaling.y * height - cast[kind].h) < 1e-5)
        const low = minimumY(asset.meshes)
        assert.ok(low >= 0, `${kind} low point at ${age}s = ${low}`)
        angles.push(tip.rotationQuaternion.toEulerAngles())
      }
      assert.ok(V.Distance(angles[1], angles[3]) > 0.15)
      assert.ok(V.Distance(angles.at(-2), angles.at(-1)) < 0.04)
    }
    f.angle = 0
    f.pin = undefined
    f.fall = 0
    assert.deepEqual(sample(), live)
  })
}
