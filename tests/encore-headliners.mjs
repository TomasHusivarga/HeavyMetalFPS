import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { battlefield } from '../scripts/model-review/survival/field.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'

const field = battlefield()
const rime = { x: 110, z: -30 }

test('Rime shots strike the transmitter steel above the plinth', () => {
  const distance = field.trace(rime, 1, 0, 65, 0, 7.74, 0.35)
  assert.ok(Math.abs(distance - 4.6) < 1e-6, `hit at ${distance}`)
  assert.equal(field.sight(rime, { x: 116, z: -30 }, 0, 7.74, 0.35), false)
  assert.equal(field.trace(rime, 1, 0, 65, 0, 7.74), 5)
  assert.equal(field.trace(rime, 1, 0, 65, 0.52), 4.48)
  assert.ok(field.open({ x: 114.47, z: -30 }, 0.52))
  assert.equal(field.trace({ x: 110, z: -14 }, 1, 0, 20, 0, 10), 20)
})

test('Cinder and Undertow decks stop shots while leaving clearance below overhangs', () => {
  assert.equal(field.trace({ x: 31, z: -110 }, 0, -1, 30, 0, 10.5), 6.5)
  assert.ok(Math.abs(field.trace({ x: -26, z: 140 }, 0, -1, 30, 0, 1) - 4.6) < 1e-6)
  assert.ok(field.open({ x: -26, z: 134 }, 0.52))
  assert.equal(field.trace({ x: -26, z: 140 }, 0, -1, 30, 0, -1.26), 7)
})

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Ray, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')
const imports = registerHooks({
  resolve(specifier, context, next) {
    if (
      specifier.startsWith('.') &&
      context.parentURL?.endsWith('.ts') &&
      !specifier.endsWith('.ts')
    )
      return next(`${specifier}.ts`, context)
    return next(specifier, context)
  },
})
const { equipment } = await import('../scripts/model-review/survival/stagecraft.ts')
const { ironworks } = await import('../scripts/model-review/survival/castings.ts')
const { workshop } = await import('../scripts/model-review/house/steel.ts')
imports.deregister()

test('all four Bone Orchard pillars reach the foundation', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const shop = workshop(scene)
  shop.metal = (name, color) => shop.mat(name, color)
  shop.paint = () => null
  shop.label = shop.sign = () => ({})
  const finishes = Object.fromEntries(
    ['steel', 'bronze', 'rock', 'cargo', 'chain', 'coal', 'lamp', 'caseSkin'].map((name) => [
      name,
      new StandardMaterial(name, scene),
    ]),
  )
  const k = ironworks(scene)
  equipment(scene, shop, finishes, k, '')
  const rocks = k.finish('Festival').filter((mesh) => mesh.material === finishes.rock)
  const base = solids.find((b) => b.kind === 'foundation' && b.zone === 4)
  for (const z of [19, 39]) {
    for (const y of [0.7, 3.8, 8]) {
      const ray = new Ray(new Vector3(-110, y, z), new Vector3(-1, 0, 0))
      const hit = ray.intersectsMeshes(rocks)[0]
      const distance = field.trace(ray.origin, -1, 0, 30, 0, y)
      assert.ok(Math.abs(distance - hit.distance) < 1e-4, `pillar hit at ${distance}`)
    }
  }
  assert.equal(field.trace({ x: -110, z: 29 }, -1, 0, 30, 0, 3), 30)
  for (const x of [-121, -127])
    for (const z of [19, 39]) {
      let lowest = Infinity
      for (const rock of rocks) {
        const vertices = rock.getVerticesData('position')
        for (let i = 0; i < vertices.length; i += 3) {
          const radius = Math.hypot(vertices[i] - x, vertices[i + 2] - z)
          if (Math.abs(radius - 4) < 1e-4) lowest = Math.min(lowest, vertices[i + 1])
        }
      }
      assert.ok(lowest <= base.y + base.h, `pillar at ${[x, z]} starts at ${lowest}`)
    }
})
