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
const { preferences } = await import('../scripts/model-review/tour/preferences.ts')
imports.deregister()

function clearance(orchard, x, y, z) {
  if (orchard) {
    if (y < 11.5) assert.ok(z > 5.94, 'Orchard pillar')
    if (y < 18.5) assert.ok(z > 4.51, 'rib or tusk')
  } else {
    assert.ok(y > 9.2 && Math.abs(x) > 16.6, 'speaker stack')
    if (y >= 14.14) assert.ok(z < -24.52, 'crest')
    if (y < 12.21) assert.ok(z > -23.49, 'pipe tips')
  }
}

function inspect(m, start, pose, orchard) {
  const matrix = m.computeWorldMatrix(true)
  const top = orchard ? 19 : 19.1
  const anchor = orchard ? 4.7 : -24.84
  const height = orchard ? 19.95 : 19.1
  const axis = orchard ? 'x' : 'z'
  const plane = orchard ? -119.3 : -24.84
  const travel = [0, 0]
  const edges = new Set()
  for (let frame = 0; frame < 100; frame++) {
    const points = pose(frame / 5)
    const bounds = m.getBoundingInfo().boundingBox
    const normals = m.getVerticesData('normal')
    const reverse = points.length / 2
    for (let i = 0; i < reverse; i += 3) {
      const [x, y, z] = [points[i], points[i + 1], points[i + 2]]
      const world = Vector3.TransformCoordinates(Vector3.FromArray(points, i), matrix)
      assert.ok(
        bounds.intersectsPoint(world),
        m.name + ' can vanish during a gust on frame ' + frame,
      )
      assert.ok(
        normals[i + 2] > 0 && normals[i + reverse + 2] < 0,
        `front and back face out ${i} ${normals[i + 2]} ${normals[i + reverse + 2]}`,
      )
      if (Math.abs(start[i + 1] - top) < 1e-4) {
        assert.ok(Math.abs(z - anchor) < 1e-4)
        assert.equal(x, start[i])
        assert.equal(y, start[i + 1])
        edges.add(Math.sign(x))
        assert.ok(Math.abs(world.y - height) < 1e-4)
        assert.ok(Math.abs(world[axis] - plane) < 1e-4)
      }
      clearance(orchard, x, y, z)
      if (y < top - 7) {
        const side = Number(x > 0)
        travel[side] = Math.max(travel[side], Math.abs(x - start[i]))
      }
    }
  }
  assert.equal(edges.size, 2)
  assert.equal(m.subMeshes.length, 1)
  for (const distance of travel) assert.ok(distance > 0.35)
}

test('stage and Orchard pennants hang clear and follow the live motion setting', (t) => {
  const engine = new NullEngine()
  const original = preferences.reduced
  t.after(() => {
    preferences.reduced = original
    engine.dispose()
  })
  preferences.reduced = false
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
  const tick = equipment(scene, shop, finishes, k)
  k.finish('Festival')
  const cloth = scene.meshes.filter((m) => m.material === finishes.caseSkin)
  assert.equal(cloth.length, 2)
  const wheel = scene.meshes.find((m) => m.name.startsWith('Ossuary flywheel'))
  const run = { amps: Array.from({ length: 4 }, () => ({ done: false })) }
  const pose = (time) => {
    tick({ time, run })
    return [wheel.rotation.z, ...cloth.map((m) => m.getVerticesData('position').slice())]
  }
  const start = pose(0)
  for (const [index, m] of cloth.entries()) {
    inspect(m, start[index + 1], (time) => pose(time)[index + 1], m.position.x < -100)
  }
  const moving = pose(20)
  assert.notEqual(moving[0], start[0])
  assert.deepEqual(pose(20), moving)
  preferences.reduced = true
  assert.deepEqual(pose(22), moving)
  preferences.reduced = false
  const resumed = pose(22.5)
  for (let i = 0; i < moving.length; i++) assert.notDeepEqual(resumed[i], moving[i])
  assert.deepEqual(pose(0), start)
  assert.deepEqual(pose(20.5), resumed)
})
