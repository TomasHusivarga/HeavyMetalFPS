import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { openStages, stageReach } from '../scripts/model-review/survival/b-sides.ts'
import { battlefield } from '../scripts/model-review/survival/field.ts'
import { altitude, terrain } from '../scripts/model-review/survival/land.ts'
import { sideStageArt } from '../scripts/model-review/survival/side-stage-art.ts'
import { preferences } from '../scripts/model-review/tour/preferences.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial, Vector3, Ray } = game('@babylonjs/core')

function fixture(t) {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const surfaces = Object.fromEntries(
    ['steel', 'bronze', 'coal'].map((m) => [m, new StandardMaterial(m, scene)]),
  )
  const update = sideStageArt(scene, surfaces)
  const stages = openStages()
  update(0, stages, stages[0])
  return { scene, update, stages }
}

test('Side stages fit the field, mark the trigger edge and lead to an unobstructed hatch', (t) => {
  const { scene, stages } = fixture(t)
  const field = battlefield()
  for (const stage of stages) {
    const meshes = scene.meshes.filter((m) => m.name.startsWith(stage.name))
    const triangles = meshes.reduce((n, m) => n + m.getTotalIndices() / 3, 0)
    t.diagnostic(`${stage.name} ${meshes.length} batches, ${triangles} triangles`)
    assert.ok(meshes.length <= 6 && triangles <= 3200)
    assert.ok(field.sight(stage, stage.deck, 0.62, terrain(stage) + 2.74))
    for (const mesh of meshes) {
      assert.equal(mesh.isPickable, false)
      const positions = mesh.getVerticesData('position')
      for (let i = 0; i < positions.length; i += 3) {
        const x = positions[i],
          z = positions[i + 2]
        const height = positions[i + 1] - altitude(x, z)
        assert.ok(height >= -0.03 && height < 0.14)
        assert.ok(field.open({ x, z }, 0.01))
      }
    }
    const down = (p, x, z) =>
      new Ray(new Vector3(p.x + x, terrain(p) + 2.74, p.z + z), Vector3.Down(), 2.75)
    const hit = (ray) => meshes.some((m) => m.intersects(ray).hit)
    assert.ok(hit(down(stage.deck, 0, 0)))
    for (let i = 0; i < 24; i++) {
      const angle = (i * Math.PI) / 12
      const probe = (r) => down(stage, r * Math.cos(angle), r * Math.sin(angle))
      assert.ok(hit(probe(stageReach - 0.08)))
      if (
        Math.abs(
          Math.cos(angle) * (stage.deck.z - stage.z) - Math.sin(angle) * (stage.deck.x - stage.x),
        ) > 4
      )
        assert.ok(!hit(probe(stageReach + 0.08)))
    }
    const dx = stage.deck.x - stage.x,
      dz = stage.deck.z - stage.z
    const n = Math.hypot(dx, dz)
    for (const sign of [-1, 1]) {
      for (const ratio of [0.35, 0.5, 0.7]) {
        const ray = down(
          stage,
          dx * ratio + (sign * 0.72 * dz) / n,
          dz * ratio - (sign * 0.72 * dx) / n,
        )
        assert.ok(hit(ray))
      }
    }
  }
})

test('Side stage lamps hand off to the champion, go dark on claim and reset on replay', (t) => {
  const before = preferences.reduced
  t.after(() => {
    preferences.reduced = before
  })
  preferences.reduced = true
  const { scene, stages, update } = fixture(t)
  const player = { x: 0, z: 0 }
  const count = scene.meshes.length
  update(1, stages, player)
  assert.ok(scene.meshes.every((m) => !m.isEnabled()))
  for (const stage of stages) {
    player.x = stage.x
    player.z = stage.z
    update(2, stages, player)
    const site = scene.meshes.filter((m) => m.isEnabled())
    assert.ok(site.length > 0 && site.every((m) => m.name.startsWith(stage.name)))
    const [pad, hatch] = site
      .filter((m) => m.material.disableLighting)
      .map((m) => m.material.emissiveColor)
    const power = (c) => Math.max(c.r, c.g, c.b)
    const idle = pad.clone()
    assert.ok(power(pad) > 2 * power(hatch))
    stage.slot = 0
    update(3, stages, player)
    assert.ok(power(hatch) > 2 * power(pad))
    const active = hatch.clone()
    update(3.5, stages, player)
    assert.ok(hatch.equals(active))
    preferences.reduced = false
    update(4, stages, player)
    assert.ok(!hatch.equals(active))
    preferences.reduced = true
    stage.claimed = true
    update(5, stages, player)
    assert.ok(power(pad) < 0.1 && power(hatch) < 0.1)
    update(0, openStages(), player)
    assert.ok(pad.equals(idle))
    assert.equal(scene.meshes.length, count)
  }
})
