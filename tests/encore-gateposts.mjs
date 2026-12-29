import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { gatepost } from '../scripts/model-review/survival/gateposts.ts'
import { local, terrain } from '../scripts/model-review/survival/land.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Ray, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')

function visibleSignal(meshes, lamp, b, cross, distance) {
  const p = local(b.face, cross, 53 + distance)
  const eye = new Vector3(p.x, terrain(p) + 2.74, p.z)
  for (let h = 4.5; h < b.h; h += 0.1) {
    const target = new Vector3(b.x, b.y + h, b.z)
    const ray = new Ray(eye, target.subtract(eye).normalize())
    const first = ray.intersectsMeshes(meshes)[0]
    if (first?.pickedMesh.material === lamp) return true
  }
  return false
}

function checkProfile(meshes, b) {
  const skyline = Array(8).fill(0)
  for (const mesh of meshes) {
    const p = mesh.getVerticesData('position')
    for (let i = 0; i < p.length; i += 3) {
      const dx = p[i] - b.x
      const dy = p[i + 1] - b.y
      const dz = p[i + 2] - b.z
      assert.ok(Math.abs(dx) <= b.w / 2 && Math.abs(dz) <= b.d / 2)
      assert.ok(dy >= -0.00001 && dy <= b.h + 0.00001)
      const across = Math.abs(b.face % 2 ? dx : dz)
      const band = Math.min(7, Math.floor(across * 4))
      skyline[band] = Math.max(skyline[band], Math.round(dy * 2))
    }
  }
  assert.equal(Math.max(...skyline), b.h * 2)
  return skyline.join(',')
}

test('paired district gateways fit their cover and show their signal from both approaches', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const s = Object.fromEntries(
    ['steel', 'chain', 'bronze', 'pale', 'lamp'].map((m) => [m, new StandardMaterial(m, scene)]),
  )
  const silhouettes = new Set()
  for (const face of [1, 2, 3, 4]) {
    const pair = new Set()
    for (const cross of [-18, 18]) {
      const { x, z } = local(face, cross, 53)
      const b = solids.find((p) => p.x === x && p.z === z)
      assert.equal(b.kind, 'gateway')
      assert.deepEqual([b.face, b.zone, b.w, b.d, b.h], [face, 0, 4, 4, 13])
      gatepost(k, s, b)
      const meshes = k.finish('Gate')
      for (const distance of [-40, 40])
        assert.ok(
          visibleSignal(meshes, s.lamp, b, cross, distance),
          `Gate ${face} from ${distance} m`,
        )
      const triangles = meshes.reduce((sum, mesh) => sum + mesh.getTotalIndices() / 3, 0)
      assert.ok(meshes.length <= 5 && triangles <= 1200)
      pair.add(checkProfile(meshes, b))
      t.diagnostic(
        `District ${face} at ${cross} m: ${triangles} triangles, ${meshes.length} materials`,
      )
    }
    assert.equal(pair.size, 1)
    silhouettes.add([...pair][0])
  }
  assert.equal(silhouettes.size, 4)
})
