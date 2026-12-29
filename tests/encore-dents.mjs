import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { impacts } from '../scripts/model-review/house/impact.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { gates } from '../scripts/model-review/survival/venues.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'
import { impactState } from './impact-state.mjs'

const imports = registerHooks({
  resolve(specifier, context, next) {
    if (
      specifier.startsWith('.') &&
      context.parentURL?.endsWith('.ts') &&
      !specifier.endsWith('.ts')
    )
      return next(specifier + '.ts', context)
    return next(specifier, context)
  },
})
const { venues } = await import('../scripts/model-review/survival/forges.ts')
const { ironworks } = await import('../scripts/model-review/survival/castings.ts')
const { workshop } = await import('../scripts/model-review/house/steel.ts')
imports.deregister()
const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, StandardMaterial, Ray, Vector3 } = game('@babylonjs/core')

function factory(t) {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const shop = workshop(scene)
  shop.label = () => ({})
  const finishes = Object.fromEntries(
    ['steel', 'bronze', 'rock', 'cargo', 'chain', 'coal', 'lamp', 'caseSkin', 'grate', 'pale'].map(
      (name) => [name, new StandardMaterial(name, scene)],
    ),
  )
  const k = ironworks(scene)
  const doors = venues(scene, shop, finishes, k)
  k.finish('Festival')
  t.after(() => engine.dispose())
  const fx = impacts(scene)
  const g = newGame('jaw', createRun())
  const locks = scene.meshes.filter((m) => m.name.startsWith('Breakable '))

  return { g, locks, doors, fx, scene }
}

function faceGate(g, gate, lateral = 0) {
  const yaw = (gate.zone - 1) * Math.PI * 0.5
  const x = Math.sin(yaw),
    z = -Math.cos(yaw)
  g.player = { x: gate.x - x * 5.5 - z * lateral, z: gate.z - z * 5.5 + x * lateral }
  g.y = gate.y + 2.74
  g.yaw = Math.atan2(gate.x - g.player.x, g.player.z - gate.z)
  g.pitch = 0
  return new Ray(
    new Vector3(g.player.x, g.y, g.player.z),
    new Vector3(Math.sin(g.yaw), 0, -Math.cos(g.yaw)),
  )
}

for (const lateral of [0, 1.35]) {
  test('Steel sparks start outside each sealed vault face at offset ' + lateral + ' m', (t) => {
    const { g, scene, locks, fx } = factory(t)
    for (const gate of gates) {
      const cast = faceGate(g, gate, lateral)
      const hit = cast.intersectsMeshes(locks)[0]
      assert.ok(hit && hit.distance > 4 && hit.distance < 6)
      const normal = hit.getNormal(true, false)
      if (Vector3.Dot(normal, cast.direction) > 0) normal.scaleInPlace(-1)
      fx.reset()
      shoot(g, false, (...args) => fx.emit(g, ...args))
      fx.update(0, 0)
      const sparks = impactState(scene, 'shard')
      assert.equal(sparks.length, 16)
      for (const p of sparks) {
        const vector = new Vector3(p.x, p.y, p.z).subtract(hit.pickedPoint)
        const clearance = Vector3.Dot(vector, normal)
        assert.ok(
          clearance >= 0 && vector.length() < 0.08,
          `Zone ${gate.zone}: spark ${clearance.toFixed(3)} m from cap`,
        )
      }
    }
  })
}

function fire({ g, fx }) {
  shoot(g, false, (...args) => fx.emit(g, ...args))
  fx.update(1 / 60, 0)
}

test('Bursting a vault takes its dents with it but leaves the other locks intact', (t) => {
  const room = factory(t)
  const { g, fx, scene, doors } = room
  for (const gate of gates) {
    faceGate(g, gate)
    fire(room)
  }
  assert.equal(impactState(scene, 'Slug dent').length, 4)
  assert.ok(g.run.field.breach(1))
  doors[1](false)
  fx.update(1 / 60, 0)
  const left = impactState(scene, 'Slug dent')
  assert.equal(left.length, 3)
  assert.ok(!left.some((p) => p.x > 120))
  fx.reset()
  assert.equal(impactState(scene, 'Slug dent').length, 0)
})

test('The shotgun scatters smaller scars across the face, while a bash leaves only sparks', (t) => {
  const room = factory(t)
  const { g, fx, scene } = room
  faceGate(g, gates[0])
  fire(room)
  const [hole] = impactState(scene, 'Slug dent')
  fx.reset()
  g.weapon = 'shotgun'
  fire(room)
  const pellets = impactState(scene, 'Slug dent')
  assert.ok(pellets.length >= 4 && pellets.length <= 9)
  assert.ok(pellets.every((p) => p.width < hole.width && Math.abs(p.z - hole.z) < 0.2))
  assert.ok(Math.max(...pellets.map((p) => p.x)) - Math.min(...pellets.map((p) => p.x)) > 0.14)
  fx.reset()
  g.player.z -= 3
  shoot(g, true, (...args) => fx.emit(g, ...args))
  fx.update(0, 0)
  assert.equal(impactState(scene, 'Slug dent').length, 0)
  assert.equal(impactState(scene, 'shard').length, 16)
})

test('Repeated shots use one bounded batch and face the slope of the ramp', (t) => {
  const room = factory(t)
  const { g, scene } = room
  g.player = { x: 0, z: -48 }
  g.y = 3.74
  g.yaw = 0
  g.pitch = -Math.PI * 0.25
  for (let i = 0; i < 120; i++) fire(room)
  const groups = scene.meshes.filter((m) => m.name === 'Slug dent')
  assert.equal(groups.length, 1)
  const mesh = groups[0]
  assert.equal(impactState(scene, 'Slug dent').length, 96)
  const m = mesh._thinInstanceDataStorage.matrixData
  const up = new Vector3(m[8], m[9], m[10]).normalize()
  assert.ok(up.y > 0.94 && Math.abs(up.z - 0.25 * up.y) < 0.001, `ramp frame ${up.asArray()}`)
  const [hole] = impactState(scene, 'Slug dent')
  assert.ok(Math.abs(hole.y - (-hole.z - 44) / 4) < 0.005)
})
