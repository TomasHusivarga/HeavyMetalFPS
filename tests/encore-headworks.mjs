import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { headworks } from '../scripts/model-review/survival/headworks.ts'
import { buildings, gates } from '../scripts/model-review/survival/venues.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial } = game('@babylonjs/core')

test('Vault machinery leaves the breach clear and covers no walkable floor at eye height', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const s = Object.fromEntries(
    ['steel', 'bronze', 'pale', 'lamp', 'cargo', 'chain', 'coal'].map((name) => [
      name,
      new StandardMaterial(name, scene),
    ]),
  )
  assert.equal(gates.length, 4)
  for (const gate of gates) {
    const { zone } = gate
    const hall = buildings.find((b) => b.chapel && b.zone === zone)
    const [span, thickness] = zone % 2 ? [gate.w, gate.d] : [gate.d, gate.w]
    const wall = zone % 2 ? hall.w : hall.d
    k.at(0, 0, 0)
    headworks(k, s, zone, 0)
    const meshes = k.finish('Vault')
    for (const mesh of meshes) {
      const p = mesh.getVerticesData('position')
      const indices = mesh.getIndices()
      for (let i = 0; i < indices.length; i += 3) {
        const a = 3 * indices[i],
          b = 3 * indices[i + 1],
          c = 3 * indices[i + 2]
        const x = [p[a], p[b], p[c]]
        const y = Math.min(p[a + 1], p[b + 1], p[c + 1])
        const z = Math.max(p[a + 2], p[b + 2], p[c + 2])
        assert.ok(Math.max(Math.min(...x), -Math.max(...x)) > span / 2 + suit.radius)
        assert.ok(Math.max(...x.map(Math.abs)) < wall / 2 - 1)
        assert.ok(
          y >= suit.eye + 1 || z <= thickness / 2 + suit.radius,
          `District ${zone} hardware clips the suit at ${y} m`,
        )
      }
    }
    const tris = meshes.reduce((sum, m) => sum + m.getTotalIndices() / 3, 0)
    assert.ok(tris > 0 && tris <= 2600)
    t.diagnostic(`District ${zone}: ${tris} triangles`)
  }
})
