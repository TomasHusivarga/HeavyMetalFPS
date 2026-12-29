import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { articulation } from '../scripts/model-review/survival/articulation.ts'
import { pursuit } from '../scripts/model-review/survival/pursuit.ts'
import { cast, enemySlot } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'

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

const snareFile = new URL('../outputs/arsenal/snare/stage.glb', import.meta.url)
test('The Snare swings the hook through its attack lane on contact, then recovers', {
  skip: !existsSync(snareFile) && 'Stage GLB absent',
}, async (t) => {
  const root = mount(t)
  const asset = await LoadAssetContainerAsync(
    new Uint8Array(readFileSync(snareFile)),
    root.getScene(),
    {
      pluginExtension: '.glb',
    },
  )
  asset.meshes[0].parent = root
  const { min, max } = root.getHierarchyBoundingVectors()
  const pose = articulation(root, 'snare', max.y - min.y)
  const hook = root.getDescendants().find((node) => node.name === 'Reaping hook')
  const blade = hook.getChildMeshes()
  const g = newGame('jaw', createRun())
  g.player = { x: 0, z: 20.3 }
  const f = g.foes.find((foe) => foe.kind === 'snare')
  Object.assign(f, { live: true, x: 0, z: 18, hp: 93, max: 93 })
  const sample = () => {
    pose(f)
    const { min, max } = hook.getHierarchyBoundingVectors()
    return V.Center(min, max).subtract(new V(f.x, 0, f.z))
  }
  const tick = () => pursuit(g, 1 / 120, () => {})
  tick()
  assert.equal(f.attack, 'claw')
  assert.ok(f.charge > 0)
  let previous
  for (let i = 0; i < 100 && f.charge; i++) {
    previous = sample()
    tick()
  }
  assert.equal(g.hp, 82)
  const contact = sample()
  assert.ok(contact.z > 1.45 && Math.abs(contact.x) < 0.55, 'hook must be in front at damage time')
  assert.ok(contact.y > 1.4 && contact.y < 2.35)
  assert.ok(V.Distance(previous, contact) < 0.1, 'no snap back to idle on the damage frame')
  for (let i = 0; i < 50; i++) tick()
  assert.ok(sample().z < 1.12)
  for (let i = 0; i < 240; i++) {
    Object.assign(f, { age: i / 12, walk: i * 0.06, speed: 5 })
    pose(f)
    assert.ok(minimumY(blade) > 0, 'hook under the ground at step ' + i)
  }
})
