import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'

const program = await build({
  stdin: {
    resolveDir: resolve('scripts/model-review'),
    contents: `export { NullEngine, Scene, Matrix, Vector3 } from '@babylonjs/core'
      export { shardMeshes, studMesh } from './survival/shards'
      export { wreckage } from './survival/fragments'
      export { enemySlot } from './survival/roster'
      export { studImpact } from './survival/stud'
      export { spawnShrapnel, stepShrapnel } from './survival/shrapnel'
      export { battlefield } from './survival/field'`,
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
  minify: true,
})
const mod = {}
new Function('module', 'exports', program.outputFiles[0].text)(mod, {})
const {
  NullEngine,
  Scene,
  Matrix,
  shardMeshes,
  studMesh,
  Vector3,
  wreckage,
  enemySlot,
  studImpact,
  spawnShrapnel,
  stepShrapnel,
  battlefield,
} = mod.exports

test('armor spins inside its local radius and the Stud Driver pins along positive Z', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const parts = shardMeshes(scene)
  const stud = studMesh(scene)
  assert.deepEqual(Object.keys(parts).sort(), ['joint', 'plate', 'shell', 'tooth'])
  assert.equal(scene.meshes.length, 5)
  for (const mesh of [...Object.values(parts), stud]) {
    assert.equal(mesh.subMeshes.length, 1)
    assert.ok(!mesh.material.needAlphaBlendingForMesh(mesh))
    assert.equal(mesh.material.getActiveTextures().length, 0)
    assert.equal(mesh.isPickable, false)
    assert.ok(mesh.getTotalIndices() / 3 <= 240, mesh.name)
    const colors = mesh.getVerticesData('color')
    const tints = new Set()
    for (let i = 0; i < colors.length; i += 4) {
      assert.equal(colors[i + 3], 1)
      tints.add(colors.slice(i, i + 3).join())
    }
    assert.ok(tints.size >= 5)
    const p = mesh.getVerticesData('position')
    const bounds = mesh.getBoundingInfo().boundingBox
    if (mesh === stud) {
      assert.equal(bounds.minimum.z, 0)
      assert.equal(bounds.maximum.z, 1)
      const radius = (low, high) => {
        let r = 0
        for (let i = 0; i < p.length; i += 3)
          if (p[i + 2] >= low && p[i + 2] <= high) r = Math.max(r, Math.hypot(p[i], p[i + 1]))
        return r
      }
      assert.ok(radius(0, 0) > 0.08)
      assert.ok(Math.abs(radius(0.2, 0.9) - 0.04) < 0.006)
      assert.ok(radius(1, 1) < 0.005)
    } else {
      assert.ok(bounds.center.length() < 1e-5, mesh.name)
      let radius = 0
      for (let i = 0; i < p.length; i += 3)
        radius = Math.max(radius, Math.hypot(p[i], p[i + 1], p[i + 2]))
      assert.ok(Math.abs(radius - 0.5) < 1e-5, mesh.name)
    }
    const batch = new Float32Array(32)
    Matrix.Identity().copyToArray(batch)
    Matrix.Translation(2, 1, 3).copyToArray(batch, 16)
    mesh.thinInstanceSetBuffer('matrix', batch, 16, false)
    assert.equal(mesh.thinInstanceCount, 2)
    t.diagnostic(`${mesh.name}: ${mesh.getTotalIndices() / 3} triangles`)
  }
})

test('a spike strikes beyond the recessed cabinet backing without crossing the far side', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const draw = wreckage(scene)
  const field = battlefield()
  const foe = enemySlot({ x: 12.68, z: -22.5 }, 0)
  const pin = studImpact(field, foe, { x: 12.68, z: -12.5 }, 2.38, 1.23)
  assert.equal(pin.wall.kind, 'amp')
  Object.assign(foe, pin.body, { pin: { ...pin, age: 0.38, duration: 0.07 }, fall: 0.25 })
  const game = { foes: [foe], time: 4, run: { shards: [], field, loops: 0 } }
  draw(game, false)
  const spike = scene.meshes.find((m) => m.name.startsWith('Stud Driver spike '))
  const pose = spike.thinInstanceGetWorldMatrices()[0]
  const head = Vector3.TransformCoordinates(Vector3.Zero(), pose)
  const tip = Vector3.TransformCoordinates(new Vector3(0, 0, 1), pose)
  assert.ok(
    head.z > foe.z && tip.z < -24.14 && tip.z > -25,
    'Spike is suspended in front of the grille',
  )
  assert.ok(Math.abs(tip.y - pin.y - (pin.z - tip.z) * pin.slope) < 1e-5)
  game.foes[0] = enemySlot({ x: 4, z: 7 }, 0)
  game.time += 2
  draw(game, false)
  assert.ok(spike.isEnabled(), 'Recycling a corpse pulled its bolt out of the cabinet')
  assert.equal(spike.thinInstanceCount, 1)
  assert.ok(spike.thinInstanceGetWorldMatrices()[0].equals(pose))
  game.time += 6
  draw(game, false)
  assert.equal(spike.isEnabled(), false)
})

test('stakes leave with a broken door or a fresh set even after the body clears', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const draw = wreckage(scene)
  const spike = scene.meshes.find((m) => m.name.startsWith('Stud Driver spike '))
  for (const reset of ['door', 'loop', 'restart']) {
    const field = battlefield()
    const foe = enemySlot({ x: -31, z: -119 }, 0, 'snare')
    const hit = studImpact(field, foe, { x: -31, z: -114 }, 7.36, 7.73)
    assert.equal(hit.wall.kind, 'door')
    Object.assign(foe, hit.body, {
      live: true,
      pin: { ...hit, age: 0.31, duration: 0.05 },
      fall: 0.25,
    })
    const game = { foes: [foe], time: 10, run: { shards: [], field, loops: 0 } }
    draw(game, false)
    assert.ok(spike.isEnabled())
    game.foes.length = 0
    game.time += 2
    draw(game, false)
    assert.ok(spike.isEnabled())
    if (reset === 'door') field.breach(0)
    if (reset === 'loop') game.run.loops++
    draw(reset === 'restart' ? { ...game, time: 0 } : game, false)
    assert.equal(spike.isEnabled(), false, reset)
  }
})

test('spikes hit their exact wall anchor, armor rests on the floor, no stale batch survives reset', (t) => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const draw = wreckage(scene)
  const p = { x: 0, z: 0, dx: 0.6, dz: -0.8, slope: -0.13, side: 0 }
  const pin = { ...p, depth: 0, x: 1.2, z: -1.6, y: 1.04, height: 1.17, body: { x: 0.6, z: -0.8 } }
  const foe = { ...pin.body, pin, kind: 'razor', live: true, fall: 0.5 }
  const shards = spawnShrapnel(p, 1.3)
  const game = { foes: [foe], run: { shards } }
  draw(game, false)
  const active = () => scene.meshes.filter((m) => m.isEnabled())
  assert.equal(active().length, 5)
  const spike = active().find((m) => m.name.startsWith('Stud Driver spike '))
  const transform = spike.thinInstanceGetWorldMatrices()[0]
  const end = Vector3.TransformCoordinates(new Vector3(0, 0, 1), transform)
  assert.ok(Vector3.Distance(end, new Vector3(pin.x, pin.y, pin.z)) < 1e-5)
  const field = battlefield()
  for (let i = 0; i < 240; i++) stepShrapnel(shards, field, 1 / 120)
  foe.live = false
  draw(game, false)
  assert.ok(!spike.isEnabled())
  assert.equal(active().length, 4)
  assert.equal(
    active().reduce((s, m) => s + m.thinInstanceCount, 0),
    6,
  )
  for (const m of active()) {
    const points = m.getVerticesData('position')
    for (const pose of m.thinInstanceGetWorldMatrices()) {
      let low = Infinity
      for (let j = 0; j < points.length; j += 3)
        low = Math.min(low, Vector3.TransformCoordinates(Vector3.FromArray(points, j), pose).y)
      assert.ok(Math.abs(low) < 0.001, m.name + ' is off the floor by ' + low)
    }
  }
  draw(game, true)
  assert.equal(active().length, 0)
  shards.length = 0
  draw(game, false)
  assert.equal(active().length, 0)
})
