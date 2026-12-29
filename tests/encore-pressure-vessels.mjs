import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { districts } from '../scripts/model-review/survival/land.ts'
import { still } from '../scripts/model-review/survival/stills.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Ray, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')

test('Undertow vessels have supported skirts, exposed gauges and distinct lid profiles', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const s = Object.fromEntries(
    ['chain', 'steel', 'lamp', 'bronze', 'coal'].map((m) => [m, new StandardMaterial(m, scene)]),
  )
  const lids = new Set()
  let triangles = 0
  let count = 0
  for (const b of solids) {
    if ((b.zone || b.face) !== 3 || !['stack', 'tank'].includes(b.kind)) continue
    const { w, d, h } = b
    const label = `${b.kind} at ${b.x},${b.z}`
    still({ k, s, w, d, h, zone: 3, accent: districts[3].accent }, b.kind === 'stack')
    const meshes = k.finish(label)
    assert.equal(meshes.length, 5, label)
    for (const mesh of meshes) triangles += mesh.getTotalIndices() / 3
    count++
    for (const side of [-1, 1]) {
      const direction = new Vector3(-side, 0, side).normalize()
      for (const y of [0.87, 1.15]) {
        const ray = new Ray(new Vector3(side * w, y, -side * d), direction)
        const hit = ray.intersectsMeshes(meshes)[0]?.pickedPoint
        assert.ok(hit && Math.hypot(hit.x, hit.z) > w / 2, `${label} unsupported at ${y}`)
      }
    }
    const lamp = meshes.find((m) => m.material === s.lamp).getBoundingInfo().boundingBox.center
    const gauge = new Ray(new Vector3(-0.06, lamp.y, -d), Vector3.Forward())
    assert.equal(gauge.intersectsMeshes(meshes)[0]?.pickedMesh.material.name, 'lamp', label)
    const rim = new Ray(new Vector3(w, h - 0.05, 0), Vector3.Left())
    const radius = rim.intersectsMeshes(meshes)[0]?.pickedPoint.x
    assert.ok(radius > w * 0.14, label)
    lids.add(radius > w / 4 ? 'broad' : 'narrow')
  }
  assert.equal(lids.size, 2)
  assert.ok(triangles <= count * 1000)
  t.diagnostic(`${triangles} triangles for ${count} vessels`)
})
