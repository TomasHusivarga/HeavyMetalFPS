import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { articulation } from '../scripts/model-review/survival/articulation.ts'
import { enemySlot } from '../scripts/model-review/survival/roster.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, TransformNode, Vector3, LoadAssetContainerAsync } =
  game('@babylonjs/core')
game('@babylonjs/loaders/glTF/2.0/index.js')
game('@babylonjs/loaders/glTF/glTFFileLoader.js')
const file = new URL('../outputs/arsenal/jaw-heavy/stage.glb', import.meta.url)

test('Jawbreaker spreads both fang rows before charging, snaps shut and resets', {
  skip: !existsSync(file) && 'Stage GLB absent',
}, async (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const root = new TransformNode('Mount jaw-heavy', scene)
  const asset = await LoadAssetContainerAsync(new Uint8Array(readFileSync(file)), scene, {
    pluginExtension: '.glb',
  })
  asset.meshes[0].parent = root
  const { min, max } = root.getHierarchyBoundingVectors()
  const pose = articulation(root, 'jaw-heavy', max.y - min.y)
  const find = (name) => root.getDescendants().find((node) => node.name === name)
  const chest = find('03 Jawbreaker | Thorax')
  const rows = [-1, 1].map((side) => {
    const row = find('Fangs ' + side)
    assert.ok(row, 'missing movable tooth row ' + side)
    assert.equal(row.parent, chest)
    return { side, meshes: row.getChildMeshes() }
  })
  const f = Object.assign(enemySlot({ x: 0, z: 0 }, 47, 'jaw-heavy'), {
    live: true,
    age: 4.2,
    attack: 'charge',
    wind: 1.08,
  })
  function measure(remaining) {
    f.charge = remaining
    pose(f)
    const inverse = chest.computeWorldMatrix(true).clone().invert()
    return rows.map(({ side, meshes }) => {
      let edge = Infinity
      for (const mesh of meshes) {
        const positions = mesh.getVerticesData('position')
        const matrix = mesh.computeWorldMatrix(true).multiply(inverse)
        const p = new Vector3()
        for (let i = 0; i < positions.length; i += 3) {
          Vector3.TransformCoordinatesFromFloatsToRef(
            positions[i],
            positions[i + 1],
            positions[i + 2],
            matrix,
            p,
          )
          if (p.z > 0.81) edge = Math.min(edge, side * p.x)
        }
      }
      assert.ok(Number.isFinite(edge), 'missing forward tooth tips')
      assert.ok(edge > 0, 'fang crosses the mouth centreline')
      return edge
    })
  }
  const closed = measure(0)
  const open = measure(f.wind * 0.57)
  const strike = measure(0.015)
  for (const [side, edge] of open.entries()) {
    assert.ok(edge > closed[side] + 0.1)
    assert.ok(strike[side] < closed[side])
  }
  for (let i = 0; i < 12; i++) {
    f.age = 4.2 + i * 0.14
    for (let n = 0; n < 40; n++) measure(f.wind * (1 - n / 40))
  }
  f.age = 4.2
  assert.deepEqual(measure(0), closed)
})
