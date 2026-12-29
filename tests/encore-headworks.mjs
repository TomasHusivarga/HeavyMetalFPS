import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { suit } from '../scripts/model-review/house/roadie-motion.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { headworks } from '../scripts/model-review/survival/headworks.ts'
import { terrain } from '../scripts/model-review/survival/land.ts'
import { manometers } from '../scripts/model-review/survival/manometers.ts'
import { collect } from '../scripts/model-review/survival/rewards.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { buildings, gates } from '../scripts/model-review/survival/venues.ts'
import { preferences } from '../scripts/model-review/tour/preferences.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')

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
    let tris = meshes.reduce((sum, m) => sum + m.getTotalIndices() / 3, 0)
    if (zone === 3) {
      const before = scene.meshes.length
      const pressure = manometers(scene, s)
      assert.equal(scene.meshes.length, before + 1)
      const hands = scene.meshes[before]
      assert.equal(hands.thinInstanceCount, 4)
      tris += (hands.getTotalIndices() / 3) * hands.thinInstanceCount
      checkPressure(
        hands,
        pressure,
        meshes.find((m) => m.material === s.bronze),
        gate,
        hall,
      )
    }
    assert.ok(tris > 0 && tris <= 2600)
    t.diagnostic(`District ${zone}: ${tris} triangles`)
  }
})

function checkPressure(hands, pressure, bronze, gate, hall) {
  const g = newGame('jaw', createRun())
  const amp = g.run.amps.find((a) => a.zone === 3)
  const readings = () =>
    hands.thinInstanceGetWorldMatrices().map((m) => {
      const tip = Vector3.TransformNormal(Vector3.Up(), m)
      return Math.atan2(-tip.x, tip.y)
    })
  const pivots = hands.thinInstanceGetWorldMatrices().map((m) => m.getTranslation())
  const metal = bronze.getVerticesData('position')
  assert.equal(new Set(pivots.map((p) => p.x)).size, 4)
  for (const p of pivots) {
    const cap = new Vector3(gate.x - p.x, p.y - terrain(hall), gate.z - p.z + 0.05)
    assert.ok(
      metal.some(
        (_, i) => i % 3 === 0 && Vector3.Distance(Vector3.FromArray(metal, i), cap) < 0.001,
      ),
      'Each spinning needle must sit behind its brass spindle',
    )
  }
  const idle = readings()
  assert.ok(idle.every((a) => a < -2))
  g.run.amps.find((a) => a.zone === 1).done = true
  pressure(g)
  assert.deepEqual(readings(), idle)
  g.player = { x: amp.x, z: amp.z }
  collect(g, true, 5, () => {})
  pressure(g)
  const half = readings()
  assert.ok(half.every((a) => Math.abs(a) < 0.025))
  assert.ok(half.some((a) => Math.abs(a) > 0.005))
  g.player.x += 12
  collect(g, false, 1, () => {})
  pressure(g)
  assert.deepEqual(readings(), half)
  preferences.reduced = true
  pressure(g)
  assert.ok(readings().every((a) => Math.abs(a) < 0.0001))
  g.player.x = amp.x
  collect(g, false, 5, () => {})
  pressure(g)
  assert.ok(amp.done && readings().every((a) => a > 2 && a < 2.25))
  preferences.reduced = false
  pressure(newGame('jaw', createRun()))
  assert.deepEqual(readings(), idle)
}
