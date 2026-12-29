import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { impacts } from '../scripts/model-review/house/impact.ts'
import { newGame } from '../scripts/model-review/house/rules.ts'
import { articulation } from '../scripts/model-review/survival/articulation.ts'
import { explode } from '../scripts/model-review/survival/damage.ts'
import { cast } from '../scripts/model-review/survival/roster.ts'
import { createRun } from '../scripts/model-review/survival/run.ts'
import { shoot } from '../scripts/model-review/survival/weapons.ts'

const game = createRequire(new URL('../scripts/model-review/package.json', import.meta.url))
const { NullEngine, Scene, TransformNode, Vector3 } = game('@babylonjs/core')

function stage(t) {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  return scene
}

function target(x, kind = 'jaw-heavy') {
  const g = newGame('jaw', createRun())
  const f = g.foes.find((actor) => actor.kind === kind)
  Object.assign(f, { live: true, hp: cast[kind].health, x, z: 20 })
  Object.assign(g, { y: 1.5, pitch: 0 })
  const events = []
  return { g, f, events, emit: (...event) => events.push(event) }
}

test('Mirrored hits follow the sight line and twist opposite shoulders without steering shove', () => {
  for (const x of [-0.8, 0, 0.8]) {
    const { g, f, events, emit } = target(x)
    shoot(g, false, emit)
    const [name, contact] = events[0]
    assert.equal(name, 'blood')
    assert.ok(Math.abs(contact.x) < 1e-6 && contact.z > f.z)
    assert.ok(Math.abs(Math.hypot(contact.x - x, contact.z - f.z) - cast[f.kind].r) < 1e-6)
    assert.ok(x ? f.twist * x < 0 : f.twist === 0)
    assert.equal(f.hp, 256 - 69)
    assert.ok(Math.abs(f.push.x - (1.44 * x) / Math.hypot(x, 7)) < 1e-6)
  }
})

test('Shotgun spread clips the shoulder instead of spilling beyond the silhouette', () => {
  const { g, f, events, emit } = target(1.1, 'snare')
  Object.assign(g, { weapon: 'shotgun', y: 3 })
  shoot(g, false, emit)
  const [, p, y] = events[0]
  assert.ok(p.x < f.x && Math.hypot(p.x - f.x, p.z - f.z) <= cast.snare.r + 1e-6)
  assert.ok(y <= cast.snare.h && y > 2)
})

test('A side blast strikes the near flank and ejects fragments away from the source', (t) => {
  const scene = stage(t)
  const fx = impacts(scene)
  t.mock.method(Math, 'random', () => 0.5)
  for (const side of [-1, 1]) {
    const { g, f, events, emit } = target(0, 'snare')
    explode(g, { x: 2 * side, z: f.z }, 4, 200, 'blast', emit)
    const event = events.find(([name]) => name === 'gib')
    const [, p] = event
    assert.ok(p.x * side > 0 && p.z === f.z)
    assert.equal(p.dx, -side)
    assert.equal(p.dz, 0)
    assert.equal(f.push.x, -13 * side)
    fx.emit(g, ...event)
    const shards = scene.meshes.filter((m) => m.name === 'shard' && m.isVisible)
    assert.ok(shards.length && shards.every((m) => m.position.x === p.x && m.position.z === p.z))
    fx.update(0.03, 0)
    assert.ok(shards.filter((m) => (m.position.x - p.x) * side < 0).length > shards.length / 2)
    assert.ok(shards.every((m) => m.position.z === p.z))
    fx.reset()
  }
})

test('Guard glances deflect to the struck side, while headshots bypass the plate', (t) => {
  const scene = stage(t)
  const fx = impacts(scene)
  t.mock.method(Math, 'random', () => 0.5)
  for (const x of [-0.66, 0.66]) {
    const { g, f, events, emit } = target(x)
    f.variant = 'guard'
    shoot(g, false, emit)
    assert.equal(events[0][0], 'steel')
    assert.equal(f.hp, 256 - 69 / 4)
    const deflected = f.reaction
    fx.emit(g, ...events[0])
    fx.update(0.03, 0)
    const shard = scene.meshes.find((m) => m.name === 'shard' && m.isVisible)
    assert.ok(shard.position.x * x < 0 && shard.position.z > events[0][1].z)
    fx.reset()
    g.y = 2.48
    shoot(g, false, emit)
    assert.equal(events[1][0], 'blood')
    assert.equal(f.hp, 256 - 69 / 4 - 145)
    assert.ok(f.precision && f.wound > 2.4 && f.reaction > deflected)
  }
})

test('Side spray lands on the crate behind the target at impact height and clears on reset', (t) => {
  const scene = stage(t)
  const fx = impacts(scene)
  t.mock.method(Math, 'random', () => 0.5)
  const { g, f, events, emit } = target(7, 'snare')
  f.z = 5
  explode(g, { x: 5, z: 5 }, 4, 200, 'blast', emit)
  const gib = events.find(([name]) => name === 'gib')
  fx.emit(g, ...gib)
  const stain = scene.meshes.find((m) => m.name === 'spatter' && m.isVisible)
  assert.ok(stain && Math.abs(stain.position.x - (11 - 3.3 / 2)) < 0.04)
  assert.ok(Math.abs(stain.position.y - gib[2]) < 1e-6)
  fx.reset()
  assert.ok(scene.meshes.every((m) => !m.isVisible))
})

test('House Lights keeps its existing camera-relative spray for ordinary points', (t) => {
  const scene = stage(t)
  const fx = impacts(scene)
  const g = newGame()
  g.yaw = Math.PI / 2
  fx.emit(g, 'blood', { x: 2, z: 8 }, 1.4)
  const shards = scene.meshes.filter((m) => m.name === 'shard' && m.isVisible)
  assert.equal(shards.length, 16)
  assert.ok(shards.every((m) => m.position.x === 2 - 0.34 && m.position.z === 8))
})

test('A flying target tilts away from a blast, then its shared pose returns to neutral', (t) => {
  const scene = stage(t)
  const root = new TransformNode('wing', scene)
  for (const name of ['Blind skull', 'Hooked spine', 'Sickle L', 'Sickle R'])
    new TransformNode(name, scene).parent = root
  const pose = articulation(root, 'razorwire', cast.razorwire.h)
  function up(f) {
    pose(f)
    return Vector3.TransformNormal(Vector3.Up(), root.computeWorldMatrix(true))
  }
  for (const side of [-1, 1]) {
    const { g, f, emit } = target(0, 'razorwire')
    const neutral = up(f)
    explode(g, { x: 2 * side, z: f.z }, 4, 10, 'blast', emit)
    assert.ok((up(f).x - neutral.x) * side < -0.15)
    f.age += 0.3
    const recovered = up(f)
    f.hitAt = -1
    assert.ok(recovered.equalsWithEpsilon(up(f), 1e-6))
  }
})
