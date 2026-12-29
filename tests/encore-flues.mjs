import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { ironworks } from '../scripts/model-review/survival/castings.ts'
import { districts } from '../scripts/model-review/survival/land.ts'
import { cinderFlues, still } from '../scripts/model-review/survival/stills.ts'
import { solids } from '../scripts/model-review/survival/venues.ts'
import { preferences } from '../scripts/model-review/tour/preferences.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial } = game('@babylonjs/core')

const hook = registerHooks({
  resolve(id, context, next) {
    return next(/^\.\.?\/[^.]+$/.test(id) ? `${id}.ts` : id, context)
  },
})
const { exhaust } = await import('../scripts/model-review/survival/exhaust.ts')
const { stageFire } = await import('../scripts/model-review/survival/fire.ts')
hook.deregister()

function checkRing(meshes, material, x, height, z, r, label) {
  const points = meshes.find((mesh) => mesh.material === material).getVerticesData('position')
  const ring = new Set()
  for (let i = 0; i < points.length; i += 3) {
    if (Math.abs(points[i + 1] - height) > 0.0001) continue
    const dx = points[i] - x
    const dz = points[i + 2] - z
    if (Math.abs(Math.hypot(dx, dz) - r) < 0.0001) ring.add([dx.toFixed(3), dz.toFixed(3)].join())
  }
  assert.ok(ring.size >= 10, `${label} missing ${material.name} ring at ${height}`)
}

test('only Cinder stacks emit, centered on both cast rims at the actual throat radius', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const k = ironworks(scene)
  const s = Object.fromEntries(
    ['chain', 'steel', 'grate', 'lamp', 'coal'].map((m) => [m, new StandardMaterial(m, scene)]),
  )
  const mouths = cinderFlues()
  assert.equal(mouths.length, 28)
  const cinder = solids.filter((b) => (b.zone || b.face) === 1)
  assert.equal(cinder.filter((b) => b.kind === 'tank').length, 7)
  const stacks = cinder.filter((b) => b.kind === 'stack')
  assert.equal(stacks.length, 14)
  assert.ok(
    stacks.some((b) => b.zone === 0),
    'Pit approach uses the Cinder kit',
  )
  for (const b of stacks) {
    const label = `stack at ${b.x},${b.z}`
    const pair = mouths.filter(
      (p) => Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2,
    )
    assert.equal(pair.length, 2, label)
    assert.notEqual(pair[0].y, pair[1].y, label)
    const [w, d] = b.face && b.face % 2 === 0 ? [b.d, b.w] : [b.w, b.d]
    k.at(b.x, b.y, b.z, b.face ? -(b.face - 1) * Math.PI * 0.5 : 0)
    still({ k, s, w, d, h: b.h, zone: 1, accent: districts[1].accent }, true)
    const meshes = k.finish(label)
    for (const { x, y, z, radius } of pair) {
      for (const [material, height, r] of [
        [s.coal, y - 0.12, radius],
        [s.steel, y, (radius * 1.13) / 0.89],
      ]) {
        checkRing(meshes, material, x, height, z, r, label)
      }
    }
  }
})

test('exhaust rises in depth order, settles for reduced motion and fades out beyond the Works', (t) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const saved = { ...preferences }
  t.after(() => {
    Object.assign(preferences, saved)
    engine.dispose()
  })
  const smoke = exhaust(scene)
  const [mesh] = scene.meshes
  assert.equal(scene.meshes.length, 1)
  assert.ok(mesh.material.disableDepthWrite)
  const noise = scene.textures.length
  stageFire(scene, {})
  assert.equal(scene.textures.length, noise, 'Pyro and exhaust should share the same noise field')

  const g = { yaw: 0, pitch: 0, y: 8.74, player: { x: 16, z: -72 }, time: 4.5 }
  let vertices
  engine.updateDynamicVertexBuffer = (_, data, _offset, bytes) => {
    vertices = data.slice(0, bytes / data.BYTES_PER_ELEMENT)
  }
  function sample() {
    vertices = new Float32Array()
    smoke(g)
    assert.equal(mesh.isEnabled(), !!vertices.length)
    return vertices
  }
  const first = sample()
  assert.ok(first.length > 0)
  assert.equal(first.length % 36, 0)
  let previous = -Infinity
  const fresh = []
  for (let i = 0; i < first.length; i += 36) {
    const [x, y, z, age, , , strength] = first.slice(i, i + 7)
    assert.ok(z >= previous && z < g.player.z)
    assert.ok(strength >= 0 && strength <= 1)
    if (age < 0.08) fresh.push({ x: (x + first[i + 18]) / 2, y: (y + first[i + 19]) / 2, z })
    previous = z
  }
  const pair = cinderFlues().filter((p) => Math.hypot(p.x - 23, p.z + 87) < 3)
  assert.equal(pair.length, 2)
  for (const p of pair)
    assert.ok(
      fresh.some(
        (q) => Math.hypot(p.x - q.x, p.z - q.z) < p.radius && q.y > p.y && q.y < p.y + 1.6,
      ),
    )
  preferences.simple = true
  const light = sample()
  assert.ok(light.length > 0 && light.length <= first.length * 0.55)
  preferences.simple = false
  preferences.reduced = true
  g.time += 17
  assert.deepEqual(sample(), first)
  preferences.reduced = false
  g.time += 0.4
  assert.notDeepEqual(sample(), first)
  g.player.z = 128
  assert.equal(sample().length, 0)
})
