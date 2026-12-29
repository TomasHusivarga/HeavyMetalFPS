import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { districts } from '../scripts/model-review/survival/land.ts'
import { still } from '../scripts/model-review/survival/stills.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial } = game('@babylonjs/core')

function checkBounds(meshes, b, label) {
  const reach = [0, 0, 0, 0, 0, 0]
  for (const mesh of meshes) {
    const points = mesh.getVerticesData('position')
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i] - b.x
      const y = points[i + 1] - b.y - b.h / 2
      const z = points[i + 2] - b.z
      for (const [j, value] of [x, -x, y, -y, z, -z].entries()) reach[j] = Math.max(reach[j], value)
    }
  }
  const bounds = [b.w, b.w, b.h, b.h, b.d, b.d]
  for (const [i, edge] of reach.entries()) assert.ok(Math.abs(edge - bounds[i] / 2) < 0.0001, label)
}

test('mill equipment fits its cover and keeps the previous field triangle budget', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const s = Object.fromEntries(
    ['chain', 'steel', 'grate', 'lamp', 'bronze', 'coal'].map((m) => [
      m,
      new StandardMaterial(m, scene),
    ]),
  )
  let triangles = 0
  let budget = 0
  const machines = new Set()
  for (const b of solids.filter(({ kind }) => kind === 'stack' || kind === 'tank')) {
    const smoke = b.kind === 'stack'
    const label = `${b.kind} at ${b.x},${b.z}`
    const [w, d] = b.face && b.face % 2 === 0 ? [b.d, b.w] : [b.w, b.d]
    k.at(b.x, b.y, b.z, b.face ? -(b.face - 1) * Math.PI * 0.5 : 0)
    const zone = b.zone || b.face
    still({ k, s, w, d, h: b.h, zone, accent: districts[zone].accent }, smoke)
    const meshes = k.finish(label)
    const pump = meshes.some((mesh) => mesh.material === s.bronze)
    assert.equal(pump, (b.zone || b.face) === 3, label)
    machines.add((pump ? 'pump' : 'exchanger') + b.kind)
    checkBounds(meshes, b, label)
    for (const mesh of meshes) triangles += mesh.getTotalIndices() / 3
    budget += smoke ? 940 : 556
  }
  assert.equal(machines.size, 4)
  assert.ok(triangles <= budget)
  t.diagnostic(`${triangles} triangles across the field, previously ${budget}`)
})
