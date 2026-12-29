import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { sideStages } from '../scripts/model-review/survival/b-sides.ts'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { engine } from '../scripts/model-review/survival/dynamos.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Ray, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')

function casing(t, b, stage) {
  const renderer = new NullEngine()
  t.after(() => renderer.dispose())
  const scene = new Scene(renderer)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const names = ['chain', 'steel', 'cargo', 'lamp', 'bronze', 'coal']
  const s = Object.fromEntries(names.map((m) => [m, new StandardMaterial(m, scene)]))
  engine({ ...b, k, s, accent: '#ffac35' }, b.kind === 'furnace', stage)
  const meshes = k.finish('Casing')
  assert.deepEqual(meshes.map((m) => m.material.name).sort(), names.sort())
  return (origin, direction) => {
    const ray = new Ray(new Vector3(...origin), new Vector3(...direction), 1.1)
    const hits = meshes.map((mesh) => mesh.intersects(ray)).filter((hit) => hit.hit)
    assert.ok(hits.length, 'missing stud backing')
    return hits.sort((a, b) => a.distance - b.distance)[0]
  }
}

test('only the Split Rail audience side has a nonluminous hub', (t) => {
  for (const stage of sideStages) {
    const b = solids.find(({ x, z }) => x === stage.tower.x && z === stage.tower.z)
    const sample = casing(t, b, stage.id)
    for (const side of [-1, 1]) {
      const hub = sample([side * (b.w / 2 + 1), b.h * 0.56 + b.d * 0.1, 0], [-side, 0, 0])
      assert.equal(
        hub.pickedMesh.material.name,
        stage.id === 'split' && side > 0 ? 'steel' : 'lamp',
      )
    }
    if (stage.id === 'hammer') {
      const wall = sample([0, b.h / 2, b.d / 2 + 1], [0, 0, -1])
      assert.equal(wall.pickedMesh.material.name, 'steel')
    }
  }
})

test('short and tall furnaces have two visible heat banks behind a projecting shield', (t) => {
  for (const h of [7, 11]) {
    const b = solids.find((b) => b.kind === 'furnace' && b.h === h)
    const sample = casing(t, b)
    for (const side of [-1, 1]) {
      const face = (height) => sample([b.w * 0.1, h * height, side * (b.d / 2 + 1)], [0, 0, -side])
      const plate = face(0.51)
      assert.equal(plate.pickedMesh.material.name, 'steel')
      for (const start of [0.22, 0.58]) {
        const bank = Array.from({ length: 44 }, (_, i) => face(start + i * 0.005))
        assert.ok(bank.some((hit) => hit.pickedMesh.material.name === 'lamp'))
        assert.ok(bank.some((hit) => hit.distance > plate.distance + 0.05))
      }
    }
  }
})
