import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial, Vector3 } = game('@babylonjs/core')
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

for (const reduced of [false, true]) {
  test(`Bone Orchard drive, reduced motion ${reduced}`, (t) => {
    const engine = new NullEngine()
    t.after(() => {
      engine.dispose()
      delete globalThis.matchMedia
    })
    globalThis.matchMedia = () => ({ matches: reduced })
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
    const tick = equipment(scene, shop, finishes, k, '')
    k.finish('Festival')
    const count = scene.meshes.length
    const wheels = scene.meshes.filter((mesh) => mesh.name.startsWith('Ossuary flywheel'))
    assert.equal(wheels.length, 1)
    const [wheel] = wheels
    const center = new Vector3(-124, 17.95, 29)
    const vertices = wheel.getVerticesData('position')
    function pose(time, done = false) {
      tick({ time, run: { amps: [{ done: true }, { done: false }, { done: true }, { done }] } })
      const matrix = wheel.computeWorldMatrix(true)
      assert.ok(
        Vector3.Distance(Vector3.TransformCoordinates(Vector3.Zero(), matrix), center) < 1e-4,
      )
      for (let i = 0; i < vertices.length; i += 3) {
        const p = Vector3.TransformCoordinates(Vector3.FromArray(vertices, i), matrix).subtract(
          center,
        )
        assert.ok(Math.hypot(p.y, p.z) < 5.6, 'Rim touches the fixed illuminated ring')
        assert.ok(Math.abs(p.x) < 1, 'Rotor leaves its bearing')
      }
      return Vector3.TransformCoordinates(new Vector3(3, 0, 0), matrix)
    }
    const start = pose(0)
    const running = pose(1)
    assert.equal(start.equals(running), reduced)
    assert.ok(running.equals(pose(1)))
    assert.ok(running.equals(pose(1, true)))
    const coasting = pose(1.5, true)
    assert.equal(running.equals(coasting), reduced)
    if (!reduced)
      assert.ok(Vector3.Distance(coasting, pose(2, true)) < Vector3.Distance(running, coasting))
    assert.ok(pose(4, true).equals(pose(12, true)))
    assert.ok(start.equals(pose(0)))
    assert.equal(scene.meshes.length, count)
  })
}
